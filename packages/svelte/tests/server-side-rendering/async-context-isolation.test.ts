import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { compile } from 'svelte/compiler';
import { render } from 'svelte/server';
import type { Component } from 'svelte';
import * as server_internal from '../../src/internal/server/index.js';
import { getContext } from '../../src/internal/server/context.js';
import { disable_async_mode_flag, enable_async_mode_flag } from '../../src/internal/flags/index.js';

function deferred<T = void>() {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>((r) => {
		resolve = r;
	});
	return { promise, resolve };
}

function compile_server_component(name: string, source: string) {
	const { js } = compile(source, {
		filename: `${name}.svelte`,
		generate: 'server',
		experimental: { async: true }
	});

	const body = js.code
		.replace(/import ['"]svelte\/internal\/flags\/async['"];\n?/g, '')
		.replace(/import \* as \$ from ['"]svelte\/internal\/server['"];\n?/g, '')
		.replace(/import \{ getContext \} from ['"]svelte['"];\n?/g, '')
		.replace(/export default function/, 'return function');

	return new Function('$', 'getContext', body)(server_internal, getContext) as Component<any>;
}

describe('concurrent SSR context isolation', () => {
	beforeAll(() => {
		enable_async_mode_flag();
	});

	afterAll(() => {
		disable_async_mode_flag();
	});

	const Victim = compile_server_component(
		'Victim',
		`
		<script>
			let { first, second, entered } = $props();
		</script>
		{#if true}
			{@const parked = (await first, entered(), await second)}
			<p>{parked}</p>
		{/if}
		`
	);

	test('does not leak ssr_context across concurrent renders via {@const fn(await ...)}', async () => {
		const Attacker = compile_server_component(
			'AttackerConst',
			`
			<script>
				import { getContext } from 'svelte';
				let { gate } = $props();
				function readSecret(_) { return getContext('secret'); }
			</script>
			{#if true}
				{@const secret = readSecret(await gate)}
				<p>{secret}</p>
			{/if}
			`
		);

		const gate = deferred();
		const first = deferred();
		const second = deferred<string>();
		const entered = deferred();

		const attacker = Promise.resolve(
			render(Attacker, {
				props: { gate: gate.promise },
				context: new Map([['secret', 'ATTACKER_OWN_DATA']])
			})
		);
		const victim = Promise.resolve(
			render(Victim, {
				props: { first: first.promise, second: second.promise, entered: entered.resolve },
				context: new Map([['secret', 'VICTIM_PRIVATE_TOKEN']])
			})
		);

		first.resolve();
		await entered.promise;
		gate.resolve();

		const result = await attacker;
		expect(result.body).toContain('ATTACKER_OWN_DATA');
		expect(result.body).not.toContain('VICTIM_PRIVATE_TOKEN');

		second.resolve('done');
		await victim;
	});

	test('does not leak ssr_context across concurrent renders via $derived(fn(await ...))', async () => {
		const Attacker = compile_server_component(
			'AttackerDerived',
			`
			<script>
				import { getContext } from 'svelte';
				let { gate } = $props();
				function readSecret(_) { return getContext('secret'); }
				const secret = $derived(readSecret(await gate));
			</script>
			<p>{secret}</p>
			`
		);

		const gate = deferred();
		const first = deferred();
		const second = deferred<string>();
		const entered = deferred();

		const attacker = Promise.resolve(
			render(Attacker, {
				props: { gate: gate.promise },
				context: new Map([['secret', 'ATTACKER_OWN_DATA']])
			})
		);
		const victim = Promise.resolve(
			render(Victim, {
				props: { first: first.promise, second: second.promise, entered: entered.resolve },
				context: new Map([['secret', 'VICTIM_PRIVATE_TOKEN']])
			})
		);

		first.resolve();
		await entered.promise;
		gate.resolve();

		const result = await attacker;
		expect(result.body).toContain('ATTACKER_OWN_DATA');
		expect(result.body).not.toContain('VICTIM_PRIVATE_TOKEN');

		second.resolve('done');
		await victim;
	});

	test('clears ssr_context while suspended so unpickled async functions cannot observe another render', async () => {
		const Attacker = compile_server_component(
			'AttackerAsyncFn',
			`
			<script>
				import { getContext } from 'svelte';
				let { gate } = $props();
				async function leak() {
					await gate;
					return getContext('secret');
				}
			</script>
			<p>{await leak()}</p>
			`
		);

		const gate = deferred();
		const first = deferred();
		const second = deferred<string>();
		const entered = deferred();

		const attacker = Promise.resolve(
			render(Attacker, {
				props: { gate: gate.promise },
				context: new Map([['secret', 'ATTACKER_OWN_DATA']])
			})
		);
		const victim = Promise.resolve(
			render(Victim, {
				props: { first: first.promise, second: second.promise, entered: entered.resolve },
				context: new Map([['secret', 'VICTIM_PRIVATE_TOKEN']])
			})
		);

		first.resolve();
		await entered.promise;
		gate.resolve();

		await expect(attacker).rejects.toThrow('lifecycle_outside_component');

		second.resolve('done');
		await victim;
	});

	test('does not leak ssr_context for Symbol.toPrimitive coercions after unpickled await', async () => {
		const Attacker = compile_server_component(
			'AttackerCoerce',
			`
			<script>
				import { getContext } from 'svelte';
				let { gate } = $props();
				async function coerce() {
					return \`prefix \${await gate}\`;
				}
			</script>
			<p>{await coerce()}</p>
			`
		);

		const gate = deferred<{ [Symbol.toPrimitive](): string }>();
		const first = deferred();
		const second = deferred<string>();
		const entered = deferred();

		const attacker = Promise.resolve(
			render(Attacker, {
				props: { gate: gate.promise },
				context: new Map([['secret', 'ATTACKER_OWN_DATA']])
			})
		);
		const victim = Promise.resolve(
			render(Victim, {
				props: { first: first.promise, second: second.promise, entered: entered.resolve },
				context: new Map([['secret', 'VICTIM_PRIVATE_TOKEN']])
			})
		);

		first.resolve();
		await entered.promise;
		gate.resolve({
			[Symbol.toPrimitive]() {
				return getContext('secret');
			}
		});

		await expect(attacker).rejects.toThrow('lifecycle_outside_component');

		second.resolve('done');
		await victim;
	});

	test.each(['toString', Symbol.toPrimitive])(
		'preserves ssr_context for awaited text coercion via %s across concurrent renders',
		async (method) => {
			const Text = compile_server_component(
				'AwaitedText',
				`
				<script>
					let { gate } = $props();
				</script>
				<output>{await gate}</output>
				`
			);

			const gates = [deferred<object>(), deferred<object>()];
			const renders = gates.map((gate, i) =>
				Promise.resolve(
					render(Text, {
						props: { gate: gate.promise },
						context: new Map([['secret', `<RENDER_${i}>`]])
					})
				)
			);

			for (const gate of gates) {
				gate.resolve({
					[method]() {
						return getContext('secret');
					}
				});
			}

			const results = await Promise.all(renders);
			for (const [i, result] of results.entries()) {
				expect(result.body).toContain(`<output>&lt;RENDER_${i}></output>`);
				expect(result.body).not.toContain(`RENDER_${1 - i}`);
			}
			expect(() => getContext('secret')).toThrow('lifecycle_outside_component');
		}
	);

	test('preserves ssr_context for {@html await ...} and computed property keys without leaking across concurrent renders', async () => {
		const Attacker = compile_server_component(
			'AttackerHtmlAndKey',
			`
			<script>
				import { getContext } from 'svelte';
				let { htmlGate, keyGate } = $props();
				const obj = $derived({ [await keyGate]: 1 });
			</script>
			<p>{@html await htmlGate}|{Object.keys(obj)[0]}</p>
			`
		);

		const htmlGate = deferred<{ toString(): string }>();
		const keyGate = deferred<{ [Symbol.toPrimitive](): string }>();
		const first = deferred();
		const second = deferred<string>();
		const entered = deferred();

		const attacker = Promise.resolve(
			render(Attacker, {
				props: { htmlGate: htmlGate.promise, keyGate: keyGate.promise },
				context: new Map([['secret', 'ATTACKER_OWN_DATA']])
			})
		);
		const victim = Promise.resolve(
			render(Victim, {
				props: { first: first.promise, second: second.promise, entered: entered.resolve },
				context: new Map([['secret', 'VICTIM_PRIVATE_TOKEN']])
			})
		);

		first.resolve();
		await entered.promise;
		htmlGate.resolve({
			toString() {
				return getContext('secret');
			}
		});
		keyGate.resolve({
			[Symbol.toPrimitive]() {
				return getContext('secret');
			}
		});

		const result = await attacker;
		expect(result.body).toContain('ATTACKER_OWN_DATA');
		expect(result.body).toContain('|ATTACKER_OWN_DATA');
		expect(result.body).not.toContain('VICTIM_PRIVATE_TOKEN');

		second.resolve('done');
		await victim;
	});
});
