import * as fs from 'node:fs';
import { it, assert, expect, vi } from 'vitest';
import { compile, compileModule, parse } from 'svelte/compiler';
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

it.each(['client', 'server', false] as const)(
	'checks media autoplay with generate: %s',
	(generate) => {
		const server = generate === 'server';
		const cases = [
			['autoplay={disabled}', false],
			["autoplay={options && 'autoplay' in options}", false],
			['autoplay muted={undefined}', true],
			['autoPlay', true],
			['autoplay MUTED', false],
			['autoplay={dynamic}', true],
			['autoplay muted={dynamic}', false],
			['autoplay bind:muted', server],
			["autoplay={''}", server],
			["autoplay muted={''}", !server],
			['autoplay=""', true],
			['autoplay muted=""', !server]
		] as const;

		for (const [attributes, warn] of cases) {
			const { warnings } = compile(
				`<script>
					const disabled = false;
					const options = null;
					let muted = $state(true);
					let { dynamic } = $props();
				</script>
				<video ${attributes}></video>`,
				{ generate }
			);
			assert.deepEqual(
				warnings.map((w) => w.code),
				warn ? ['a11y_autoplay'] : [],
				attributes
			);
		}
	}
);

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
	['<script>let n = 0;</script><input bind:value={n}>', 'n'],
	['<script>let n = 0;</script><button onclick={() => n++}>{String(n)}</button>', 'n'],
	[
		'<script>import { writable } from "svelte/store"; let count = writable(0);</script><button onclick={() => count = writable(1)}>{$count}</button>',
		'count'
	],
	[
		'<script module>import { writable } from "svelte/store"; let count = writable(0);</script><button onclick={() => count = writable(1)}>{$count}</button>',
		'count'
	],
	[
		'<script>import { Counter } from "./counter.svelte.js"; let counter = new Counter();</script><button onclick={() => counter = new Counter()}>{counter.value}</button>',
		'counter'
	],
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
	'<script>import { SvelteURL } from "svelte/reactivity"; const urls = [new SvelteURL("https://example.com/")];</script>{#each urls as url}<input bind:value={url.pathname}>{url.href}{/each}',
	'<script>import { count } from "./stores.js";</script>{$count}',
	'<script>import { writable } from "svelte/store"; let count = writable(0);</script>{$count}',
	'<script>import { writable } from "svelte/store"; let count = writable(0);</script><button onclick={() => count = writable($count + 1)}>Next</button>',
	'<script module>import { writable } from "svelte/store"; let count = writable(0);</script>{$count}',
	'<script module>let n = 0;</script><button onclick={() => n++}>{n}</button>',
	'<script>let n = 0; function read() { return n; }</script><button onclick={() => n++}>{read()}</button>',
	'<script>let n = 0;</script><button onclick={() => n++}>{(() => n)()}</button>',
	'<script>let n = 0;</script><input bind:value={() => n, v => n = v}>',
	'<script>let n = 0;</script>{const initial = n}<button onclick={() => n++}>{initial}</button>',
	'<script>let handlers = {};</script><button onclick={() => handlers = { click() {} }}>Enable</button><button onclick={handlers.click}>Test</button>',
	'{#each [1, 2] as item}<!-- svelte-ignore legacy_mode_deprecated --><input bind:value={item}>{/each}',
	'<!-- svelte-ignore legacy_mode_deprecated -->\n<svelte:options runes={false} /><p>Hello</p>',
	'<script>import { beforeUpdate, afterUpdate } from "svelte";</script>',
	'<script>let n = 0;</script><button onclick={() => n++}>click</button>',
	'<script>let element;</script>{#if true}<div bind:this={element}></div>{/if}',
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

it.each([undefined, true])('warns about legacy syntax with runes: %s', (runes) => {
	const cases = [
		['<script context="module"></script>', 'script_context_deprecated'],
		['<svelte:options accessors />', 'options_deprecated_accessors'],
		['<svelte:options immutable />', 'options_deprecated_immutable'],
		['<button on:click={fn}>click</button>', 'event_directive_deprecated'],
		['<Widget on:change={fn} />', 'event_directive_deprecated'],
		['<svelte:element this={tag} on:input={fn} />', 'event_directive_deprecated'],
		['<svelte:window on:resize={fn} />', 'event_directive_deprecated'],
		['<svelte:document on:click={fn} />', 'event_directive_deprecated'],
		['<svelte:body on:mouseenter={fn} />', 'event_directive_deprecated'],
		['<svelte:component this={Widget} />', 'svelte_component_deprecated'],
		['{#if ok}<svelte:self />{/if}', 'svelte_self_deprecated'],
		['<slot />', 'slot_element_deprecated'],
		['{$$slots.header}', 'slots_deprecated'],
		['<Widget let:x let:y>{x}{y}</Widget>', 'let_directive_deprecated'],
		['<Widget><h1 slot="title">Title</h1></Widget>', 'slot_attribute_deprecated'],
		[
			'<Widget><svelte:fragment slot="item" let:x>{x}</svelte:fragment></Widget>',
			'svelte_fragment_deprecated'
		],
		['{@debug value}', 'debug_tag_deprecated']
	];

	for (const [source, code] of cases) {
		const { warnings } = compile(source, { generate: false, runes });
		assert.deepEqual(
			warnings.map((w) => w.code),
			[code],
			source
		);
	}
});

it.each([undefined, true])('suggests a capturing event attribute with runes: %s', (runes) => {
	const { warnings } = compile('<svelte:window on:click|capture={fn} />', {
		generate: false,
		runes
	});
	assert.include(warnings[0].message, '`onclickcapture`');
});

it.each([undefined, true])('suggests explicit listener options with runes: %s', (runes) => {
	const { warnings } = compile(
		`<svelte:window on:touchmove|nonpassive={fn} on:wheel|capture|passive={fn} />
		<button on:touchmove|preventDefault={fn} on:touchstart|capture|preventDefault={fn}>Drag</button>`,
		{ generate: false, runes }
	);
	assert.lengthOf(warnings, 4);
	for (const warning of warnings) {
		assert.equal(warning.code, 'event_directive_deprecated');
		assert.include(warning.message, '`on` from `svelte/events`');
	}
	assert.include(warnings[0].message, '`{ passive: false }`');
	assert.include(warnings[1].message, '`{ passive: true, capture: true }`');
	assert.include(warnings[2].message, '`{ passive: false }`');
	assert.include(warnings[3].message, '`{ passive: false, capture: true }`');
});

it.each([undefined, true])(
	'suggests callback props for forwarded events with runes: %s',
	(runes) => {
		const { warnings } = compile(
			`<button on:click|capture on:touchmove|preventDefault>Drag</button>
		<Widget on:change />`,
			{ generate: false, runes }
		);
		assert.lengthOf(warnings, 3);
		for (const warning of warnings) {
			assert.equal(warning.code, 'event_directive_deprecated');
			assert.include(warning.message, 'callback prop');
		}
		assert.include(warnings[0].message, '`onclickcapture`');
		assert.include(warnings[1].message, '`{ passive: false }`');
		assert.include(warnings[2].message, '`onchange`');
	}
);

it.each([undefined, true])('ignores root attribute deprecations with runes: %s', (runes) => {
	const { warnings } = compile(
		`<!-- svelte-ignore script_context_deprecated -->
			<!-- prettier-ignore -->
			<script context="module"></script>
			<!-- svelte-ignore options_deprecated_accessors, options_deprecated_immutable -->
			<svelte:options accessors immutable />`,
		{ generate: false, runes }
	);
	assert.deepEqual(warnings, []);
});

it.each([undefined, true])(
	'scopes root attribute ignores to the next tag with runes: %s',
	(runes) => {
		const { warnings } = compile(
			`<!-- svelte-ignore script_context_deprecated, options_deprecated_accessors -->
			<script context="module"></script>
			<!-- svelte-ignore options_deprecated_immutable, event_directive_deprecated -->
			<svelte:options accessors immutable />
			<button on:click={fn}>click</button>`,
			{ generate: false, runes }
		);
		assert.deepEqual(
			warnings.map((w) => w.code),
			['options_deprecated_accessors', 'event_directive_deprecated']
		);
	}
);

it('applies stacked ignores to both the module script and its contents', () => {
	const { warnings } = compile(
		`<!-- svelte-ignore script_context_deprecated -->
			<!-- svelte-ignore state_referenced_locally -->
			<script context="module">
				let x = $state(0);
				let y = x;
				x++;
			</script>`,
		{ generate: false }
	);
	assert.deepEqual(warnings, []);
});

it('locates unknown codes in stacked script ignores', () => {
	const source = `<!-- svelte-ignore invalid_code -->
		<!-- svelte-ignore script_context_deprecated -->
		<script context="module"></script>`;
	const { warnings } = compile(source, { generate: false, runes: true });
	assert.lengthOf(warnings, 1);
	assert.equal(warnings[0].code, 'unknown_code');
	assert.equal(warnings[0].start?.character, source.indexOf('invalid_code'));
});

it.each([undefined, true])('does not carry ignores across scripts with runes: %s', (runes) => {
	const { warnings } = compile(
		`<!-- svelte-ignore script_context_deprecated -->
			<script></script>
			<script context="module"></script>`,
		{ generate: false, runes }
	);
	assert.deepEqual(
		warnings.map((w) => w.code),
		['script_context_deprecated']
	);
});

it.each([undefined, true])(
	'warns when forwarding a native slot to a component with runes: %s',
	(runes) => {
		const { warnings } = compile('<Widget><slot name="title" slot="header" /></Widget>', {
			generate: false,
			runes,
			customElement: true
		});
		assert.deepEqual(
			warnings.map((w) => w.code),
			['slot_attribute_deprecated']
		);
	}
);

it.each([undefined, true])('scopes ignores to the next slot child with runes: %s', (runes) => {
	const { warnings } = compile(
		`<Widget>
			<!-- svelte-ignore svelte_fragment_deprecated -->
			<svelte:fragment>Default</svelte:fragment>
			<svelte:fragment slot="header">Title</svelte:fragment>
			<!-- svelte-ignore svelte_fragment_deprecated -->
			<svelte:fragment slot="footer">Footer</svelte:fragment>
			<svelte:fragment>More</svelte:fragment>
		</Widget>`,
		{ generate: false, runes }
	);
	assert.sameDeepMembers(
		warnings.map((w) => [w.code, w.start?.line]),
		[
			['svelte_fragment_deprecated', 4],
			['svelte_fragment_deprecated', 7]
		]
	);
});

it.each([undefined, true])('ignores warnings on explicit default slots with runes: %s', (runes) => {
	const { warnings } = compile(
		`<Widget>
			<!-- svelte-ignore slot_attribute_deprecated -->
			<span slot="default">Hello</span>
		</Widget>
		<Widget>
			<!-- svelte-ignore svelte_fragment_deprecated -->
			<svelte:fragment slot="default">Hello</svelte:fragment>
		</Widget>`,
		{ generate: false, runes }
	);
	assert.deepEqual(warnings, []);
});

it.each([undefined, true])('preserves native slot interop with runes: %s', (runes) => {
	const { warnings } = compile(
		`<Widget slot="prop" />
			<custom-element><p slot="title">Title</p><slot name="title" slot="header" /></custom-element>
			{#if $$slots.item}<slot name="item" />{/if}`,
		{ generate: false, runes, customElement: true }
	);
	assert.deepEqual(warnings, []);
});

it('only warns about references to the implicit $$slots object', () => {
	const { warnings } = compile('<script>function get($$slots) { return $$slots; }</script>', {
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

it.each([4, 5] as const)(
	'warns once when compatibility.componentApi is set to %i',
	async (componentApi) => {
		// Each value must be the first one seen by the compiler.
		vi.resetModules();
		const { compile } = await import('svelte/compiler');

		function warnings(componentApi?: 4 | 5) {
			return compile('', { compatibility: { componentApi } }).warnings.map((w) => w.code);
		}

		assert.deepEqual(warnings(), []);
		assert.deepEqual(warnings(componentApi), ['options_deprecated_component_api']);
		assert.deepEqual(warnings(4), []);
		assert.deepEqual(warnings(5), []);
	}
);

it.each(['class', 'style'] as const)(
	'rejects invalid %s directive shorthand names',
	(directive) => {
		for (const name of [
			'foo-bar',
			'--accent',
			'foo.bar',
			'foo:bar',
			'123',
			'1abc',
			'if',
			'await',
			'yield',
			'true'
		]) {
			const source = `<div ${directive}:${name}></div>`;
			const start = source.indexOf(':') + 1;
			const error = expect.objectContaining({
				code: 'directive_invalid_shorthand',
				message: expect.stringContaining('Directive shorthand requires a JavaScript identifier'),
				position: [start, start + name.length]
			});

			for (const generate of [false, 'client', 'server'] as const) {
				expect(() => compile(source, { generate }), source).toThrowError(error);
			}
			expect(() => parse(source), source).toThrowError(error);
			expect(parse(source, { modern: true, loose: true }).fragment.nodes[0]).toMatchObject({
				attributes: [{ name }]
			});
		}
	}
);

it('validates only the shorthand name, excluding the modifier', () => {
	const source = '<div style:font-size|important></div>';
	expect(() => compile(source, { generate: false })).toThrowError(
		expect.objectContaining({
			code: 'directive_invalid_shorthand',
			position: [11, 20]
		})
	);
});

it.each(['client', 'server', false] as const)(
	'accepts Unicode shorthand and explicit directive values with generate: %s',
	(generate) => {
		compile(
			`<script>
				let café = 'red';
				let 𐊧 = 'blue';
				let a\u200c = true;
				let _2 = true;
				let color = 'red';
				const actions = { nested() {} };
			</script>
			<div
				class:café class:𐊧 class:a\u200c class:_2
				style:café style:𐊧 style:color|important
				class:foo-bar={true} class:foo.bar={true} class:if={true}
				style:font-size="12px" style:--accent={color} style:if="red"
				use:actions.nested
			></div>`,
			{ generate }
		);
	}
);

it.each(['client', 'server', false] as const)(
	'preserves existing eval and arguments shorthand semantics with generate: %s',
	(generate) => {
		compile('<div class:eval style:eval style:arguments></div>', { generate });
		expect(() => compile('<div class:arguments></div>', { generate })).toThrowError(
			expect.objectContaining({ code: 'invalid_arguments_usage' })
		);
	}
);
