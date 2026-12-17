import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { compile } from 'svelte/compiler';
import { render } from 'svelte/server';
import type { Component } from 'svelte';
import * as server_internal from '../../src/internal/server/index.js';
import { getContext, setContext } from '../../src/internal/server/context.js';
import { onDestroy } from '../../src/index-server.js';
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

	test.each([
		['async helper', 'store', '{await read()}'],
		['async helper with an awaited store', 'await Promise.resolve(store)', '{await read()}'],
		[
			'failed snippet after an async error',
			'store',
			`<svelte:boundary>
				{await Promise.reject('error')}
				{#snippet failed()}{$s}-{$s}{/snippet}
			</svelte:boundary>`
		]
	])('%s shares a subscription until teardown', async (_, expression, template) => {
		const Component = compile_server_component(
			'StoreHelper',
			`
			<script>
				let { store } = $props();
				const s = ${expression};
				async function read() {
					await Promise.resolve();
					return [$s, $s].join('-');
				}
			</script>
			${template}
			`
		);

		let starts = 0;
		let stops = 0;
		const store = {
			subscribe(run: (value: number) => void) {
				run(++starts);
				return () => stops++;
			}
		};

		const { body } = await render(Component, { props: { store }, transformError: () => 'error' });
		expect(body).toContain('1-1');
		expect(starts).toBe(1);
		expect(stops).toBe(1);
	});

	test.each([
		'<Child {gate} />',
		'{#if true}{@const value = await gate}{value}{/if}',
		'<div>{const value = await gate}{value}</div>'
	])('a discarded component can cancel %s from onDestroy', async (template) => {
		const Child = compile_server_component(
			'Child',
			`<script>let { gate } = $props(); const value = await gate;</script>{value}`
		);
		const Parent = compile_server_component(
			'Parent',
			`<script>
					let { Child, gate, register } = $props();
					register();
				</script>${template}`
		);
		const App = compile_server_component(
			'App',
			`<script>let { Parent, ...props } = $props();</script>
				<svelte:boundary>
					{await Promise.reject('error')}
					<Parent {...props} />
					{#snippet failed()}failed{/snippet}
				</svelte:boundary>`
		);

		const gate = deferred();
		let cancelled = false;
		function register() {
			onDestroy(() => {
				cancelled = true;
				gate.resolve();
			});
		}
		const { body } = await render(App, {
			props: { Parent, Child, gate: gate.promise, register },
			transformError: () => 'error'
		});
		expect(body).toContain('failed');
		expect(cancelled).toBe(true);
	});

	test.each([
		`{await gate}<div>{const value = await Promise.reject('error')}{value}</div>`,
		`{await Promise.reject('error')}<div>{const a = await gate}{a}</div><div>{const b = await 1}{b}</div>`
	])('a pending sibling does not block the fallback for %s', async (template) => {
		const App = compile_server_component(
			'App',
			`<script>let { gate } = $props();</script>
				<svelte:boundary>
					${template}
					{#snippet failed()}failed{/snippet}
				</svelte:boundary>`
		);

		const gate = deferred();
		const { body } = await render(App, {
			props: { gate: gate.promise },
			transformError: () => 'error'
		});
		expect(body).toContain('failed');
		gate.resolve();
	});

	test('a template declaration does not hide a rejected instance script', async () => {
		const App = compile_server_component(
			'App',
			`<script>let { fail } = $props(); await fail();</script>
				<div>{const value = await 1}{value}</div>`
		);

		const result = render(App, { props: { fail: () => Promise.reject(new Error('boom')) } });
		await expect(Promise.resolve(result)).rejects.toThrow('boom');
	});

	test('a discarded helper does not attach its subscription to the next WebContainer render', async () => {
		const First = compile_server_component(
			'First',
			`
			<script>
				let { store, gate } = $props();
				async function read() { await gate; return $store; }
				function fail() { throw new Error('boom'); }
			</script>
			<svelte:boundary>
				{await read()}{fail()}
				{#snippet failed()}failed{/snippet}
			</svelte:boundary>
		`
		);
		const Second = compile_server_component(
			'Second',
			`
			<script>
				let { gate, started } = $props();
				started();
			</script>
			{await gate}
		`
		);

		const first = deferred();
		const second = deferred<string>();
		const started = deferred();
		let stopped = false;
		const store = {
			subscribe(run: (value: string) => void) {
				run('value');
				return () => {
					stopped = true;
					throw new Error('first cleanup');
				};
			}
		};

		const original = Object.getOwnPropertyDescriptor(process.versions, 'webcontainer');
		Object.defineProperty(process.versions, 'webcontainer', { value: 'test', configurable: true });
		try {
			const { body } = await render(First, {
				props: { gate: first.promise, store },
				transformError: () => 'error'
			});
			expect(body).toContain('failed');
			const result = Promise.resolve(
				render(Second, {
					props: { gate: second.promise, started: started.resolve }
				})
			);
			await started.promise;
			first.resolve();
			await new Promise((resolve) => setTimeout(resolve, 0));
			second.resolve('done');
			expect((await result).body).toContain('done');
			expect(stopped).toBe(true);
		} finally {
			if (original) Object.defineProperty(process.versions, 'webcontainer', original);
			else Reflect.deleteProperty(process.versions, 'webcontainer');
		}
	});

	test('restores context for static blocks after evaluating computed class keys', async () => {
		const Component = compile_server_component(
			'StaticBlock',
			`
			<script>
				import { getContext } from 'svelte';
				const C = $derived(class {
					static { this.value = getContext('key'); }
					[await 0]() {}
				});
			</script>
			<p>{C.value}</p>
			`
		);

		const result = await render(Component, { context: new Map([['key', 'ok']]) });
		expect(result.body).toContain('ok');
	});

	test('clears restored context when an async derived throws', async () => {
		const Component = compile_server_component(
			'ThrowingDerived',
			`
			<script>
				let { fail } = $props();
				const value = $derived(fail(await 0));
			</script>
			<p>{value}</p>
			`
		);

		let read!: Promise<unknown>;
		function fail() {
			read = Promise.resolve().then(() => getContext('key'));
			throw new Error(getContext('key'));
		}

		const result = render(Component, { props: { fail }, context: new Map([['key', 'boom']]) });
		await expect(Promise.resolve(result)).rejects.toThrow('boom');
		await expect(read).rejects.toThrow('lifecycle_outside_component');
	});

	test('clears restored context when an instance script tries to set context after an await', async () => {
		const Component = compile_server_component(
			'LateContext',
			`
			<script>
				let { fail } = $props();
				fail(await 0);
			</script>
			`
		);

		let read!: Promise<unknown>;
		function fail() {
			read = Promise.resolve().then(() => getContext('key'));
			setContext('key', 'too late');
		}

		const result = render(Component, { props: { fail } });
		await expect(Promise.resolve(result)).rejects.toThrow('set_context_after_init');
		await expect(read).rejects.toThrow('lifecycle_outside_component');
	});

	test('does not restore context before an implicit for-await suspension', async () => {
		const Component = compile_server_component(
			'ForAwait',
			`
			<script>
				let { iterable } = $props();
				for await (const value of iterable(await 0)) {}
			</script>
			`
		);

		let read!: Promise<unknown>;
		function iterable() {
			read = Promise.resolve().then(() => getContext('key'));
			return [];
		}

		const result = render(Component, { props: { iterable } });
		await result;
		await expect(read).rejects.toThrow('lifecycle_outside_component');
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
});
