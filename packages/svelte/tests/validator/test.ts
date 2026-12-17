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
				start: { line: w.start?.line, column: w.start?.column },
				end: { line: w.end?.line, column: w.end?.column }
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
		`<svelte:window on:touchmove|nonpassive={fn} on:wheel|capture|passive={fn} />`,
		{ generate: false, runes }
	);
	assert.lengthOf(warnings, 2);
	for (const warning of warnings) {
		assert.equal(warning.code, 'event_directive_deprecated');
		assert.include(warning.message, '`on` from `svelte/events`');
	}
	assert.include(warnings[0].message, '`{ passive: false }`');
	assert.include(warnings[1].message, '`{ passive: true, capture: true }`');
});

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
