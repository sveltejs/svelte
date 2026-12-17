import * as fs from 'node:fs';
import { it, assert } from 'vitest';
import { compile, compileModule } from 'svelte/compiler';
import { try_load_json } from '../helpers.js';
import { suite, type BaseTest } from '../suite.js';
import type { CompileError } from '#compiler';

interface ValidatorTest extends BaseTest {
	compileOptions?: Partial<import('#compiler').CompileOptions>;
	error?: {
		code: string;
		message: string;
	};
}

/**
 * Remove the "https://svelte.dev/e/..." link
 */
function strip_link(message: string) {
	return message.slice(0, message.lastIndexOf('\n'));
}

const { test, run } = suite<ValidatorTest>(async (config, cwd) => {
	const expected_warnings = try_load_json(`${cwd}/warnings.json`) || [];
	const expected_errors = try_load_json(`${cwd}/errors.json`);
	const options = try_load_json(`${cwd}/options.json`);

	let error;

	try {
		const module = fs.existsSync(`${cwd}/input.svelte.js`);

		const input = (
			module
				? fs.readFileSync(`${cwd}/input.svelte.js`, 'utf-8')
				: fs.readFileSync(`${cwd}/input.svelte`, 'utf-8')
		)
			.replace(/\s+$/, '')
			.replace(/\r/g, '');

		const { warnings } = (module ? compileModule : compile)(input, {
			...config.compileOptions,
			generate: false,
			...options
		});

		assert.deepEqual(
			warnings.map((w) => ({
				code: w.code,
				message: strip_link(w.message),
				start: w.start ? { line: w.start.line, column: w.start.column } : null,
				end: w.end ? { line: w.end.line, column: w.end.column } : null
			})),
			expected_warnings
		);
	} catch (e) {
		error = e as CompileError;
	}

	const expected = expected_errors && expected_errors[0];

	if (error && expected) {
		assert.deepEqual(
			{
				code: error.code,
				message: strip_link(error.message),
				start: { line: error.start?.line, column: error.start?.column },
				end: { line: error.end?.line, column: error.end?.column }
			},
			{
				code: expected.code,
				message: expected.message,
				start: expected.start,
				end: expected.end
			}
		);
	} else if (expected) {
		throw new Error(`Expected an error: ${expected.message}`);
	} else if (error) {
		throw error;
	}
});

export { test };

await run(__dirname);

it.each([
	[
		'<script>let x = 0; export let y; $: z = y;</script><button onclick={() => x++}>{x}{z}</button>',
		'export let y;'
	],
	['<script>$: x = 1; export let y;</script>{x}{y}', '$: x = 1;'],
	['<script>let x; export { x as y };</script>{x}', 'export { x as y };'],
	['<script>export var x;</script>{x}', 'export var x;'],
	['<div {...$$props} {...$$restProps}></div>', '$$props'],
	['<script>const rest = $$restProps; export let x;</script>{x}{rest}', '$$restProps'],
	['<script>let n = 0;</script><button onclick={() => n++}>{n}</button>', 'n'],
	['<script>let obj = { n: 0 };</script><button onclick={() => obj.n++}>{obj.n}</button>', 'obj'],
	['<script>let n = 0;</script><input bind:value={() => n, v => n = v}>', 'n'],
	[
		'<script>import { writable } from "svelte/store"; let count = writable(0);</script><button onclick={() => count = writable(1)}>{$count}</button>',
		'count'
	],
	[
		'<script module>import { writable } from "svelte/store"; let count = writable(0);</script><button onclick={() => count = writable(1)}>{$count}</button>',
		'count'
	],
	[
		'<script module>let items = [{ n: 0 }];</script>{#each items as item}<button onclick={() => item.n++}>{item.n}</button>{/each}',
		'items'
	],
	[
		'<script>let n = 1; const scale = x => x * n;</script><button onclick={() => n++}>{scale(2)}</button>',
		'n'
	],
	[
		'<script>import { Counter } from "./counter.svelte.js"; let counter = new Counter();</script><button onclick={() => counter = new Counter()}>{counter.value}</button>',
		'counter'
	],
	['<script>let n = 0;</script><button onclick={() => n++}>{(() => n)()}</button>', 'n'],
	[
		'<script>let n = 0; function get() { return n; }</script><button onclick={() => n++}>Next</button><input bind:value={get, v => n = v}>',
		'n'
	],
	['<script>let n = 0; const get = () => n;</script><input bind:value={get, v => n = v}>', 'n'],
	[
		'<script>import { writable } from "svelte/store"; const items = writable(["a"]);</script>{#each $items as item}<button onclick={() => item += "!"}>{item}</button>{/each}',
		'item += "!"'
	],
	['{#each [1, 2] as item}<input bind:value={item}>{/each}', 'bind:value={item}'],
	['<svelte:options runes={false} />', 'runes={false}'],
	[
		'<!-- svelte-ignore legacy_mode_deprecated --><p>Hello</p><svelte:options runes={false} />',
		'runes={false}'
	]
])('warns once about legacy mode at the first relevant syntax: %s', (source, expected) => {
	const { warnings } = compile(source, { generate: false });
	assert.deepEqual(
		warnings.map((w) => w.code),
		['legacy_mode_deprecated']
	);
	assert.equal(source.slice(warnings[0].start?.character, warnings[0].end?.character), expected);
});

it.each([
	'<p>Hello</p>',
	'<script>import { counter } from "./state.svelte.js";</script>{counter.value}',
	'<script>import { SvelteURL } from "svelte/reactivity"; const url = new SvelteURL("https://example.com/");</script><input bind:value={url.pathname}><output>{url.href}</output>',
	'<script>import { Counter } from "./counter.svelte.js"; let counter = new Counter();</script><button onclick={() => counter.value++}>{counter.value}</button>',
	'<script>import { count } from "./stores.js";</script>{$count}',
	'<script>import { writable } from "svelte/store"; let count = writable(0);</script>{$count}',
	'<script>import { writable } from "svelte/store"; let count = writable(0);</script><button onclick={() => count = writable($count + 1)}>Next</button>',
	'<script module>import { writable } from "svelte/store"; let count = writable(0);</script>{$count}',
	'<script module>let n = 0;</script><button onclick={() => n++}>{n}</button>',
	'<script>let n = 0;</script>{Promise.resolve().then(() => n++)}',
	'<script>import { stream } from "./stream.js"; let n = 0;</script><button onclick={() => n++}>{stream.map(x => x * n)}</button>',
	'<script>import { stream } from "./stream.js"; let n = 0; const scale = x => x * n;</script><button onclick={() => n++}>{stream.map(scale)}</button>',
	'<script>let n = 0;</script>{(() => n = 1)()}',
	'<script>let n = 0;</script><button onclick={() => n++}>{(function* () { yield n; })()}</button>',
	'<script>let n = 0; function set(v) { n = v; }</script><button onclick={() => n++}>Next</button><input bind:value={() => 0, set}>',
	'<script>let n = 0;</script><input bind:value={() => 0, v => n = v}>',
	'{#each [1, 2] as item}<!-- svelte-ignore legacy_mode_deprecated --><input bind:value={item}>{/each}',
	'<!-- svelte-ignore legacy_mode_deprecated -->\n<svelte:options runes={false} /><p>Hello</p>',
	'<script>import { beforeUpdate, afterUpdate } from "svelte";</script>',
	'<script>let n = 0;</script><button onclick={() => n++}>click</button>',
	'<script>let element;</script><div bind:this={element}></div>',
	'<script>label: for (;;) break label;</script>',
	'<script>let n = $state(0);</script><button onclick={() => n++}>{n}</button>',
	'<script>// svelte-ignore legacy_mode_deprecated\nexport let x; $: y = x;</script>{y}'
])('does not warn about legacy mode: %s', (source) => {
	assert.deepEqual(compile(source, { generate: false }).warnings, []);
});

it.skip('errors if options.name is illegal', () => {
	assert.throws(() => {
		compile('<div></div>', {
			name: 'not.valid',
			generate: false
		});
	}, /options\.name must be a valid identifier/);
});

it.skip('check warning position', () => {
	const { warnings } = compile('\n  <img \n src="foo.jpg">\n', {
		generate: false
	});

	assert.deepEqual(warnings, [
		{
			code: 'a11y-missing-attribute',
			message: 'A11y: `<img>` element should have an alt attribute',
			start: { column: 2, line: 2, character: 3 },
			end: { column: 15, line: 3, character: 24 }
		}
	]);
});

it.skip('warns if options.name is not capitalised', () => {
	const { warnings } = compile('<div></div>', {
		name: 'lowercase',
		generate: false
	});

	assert.deepEqual(
		warnings.map((w) => ({
			code: w.code,
			message: w.message
		})),
		[
			{
				code: 'options-lowercase-name',
				message: 'options.name should be capitalised'
			}
		]
	);
});

it('does not warn if options.name begins with non-alphabetic character', () => {
	const { warnings } = compile('<div></div>', {
		name: '_',
		generate: false
	});

	assert.deepEqual(warnings, []);
});

it('errors if namespace is provided but unrecognised', () => {
	assert.throws(() => {
		compile('<div></div>', {
			name: 'test',
			// @ts-expect-error
			namespace: 'svefefe'
		});
	}, /namespace should be one of "html", "mathml" or "svg"/);
});
