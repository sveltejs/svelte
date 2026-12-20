import { assert, describe, expect, it } from 'vitest';
import { compile, type CompileOptions } from 'svelte/compiler';

function component(depth: number, selector = '&, &, div') {
	return `<script>import Button from './Button.svelte';</script>
		<Button/><div></div>
		<style>Button { ${`${selector} { `.repeat(depth)}color: red;${'}'.repeat(depth)} }</style>`;
}

const options: CompileOptions = { experimental: { scopedComponentStyles: true } };

describe('component style markers', () => {
	for (const fragments of ['html', 'tree'] as const) {
		it(`puts static markers in the ${fragments} template without an attribute effect`, () => {
			const { js } = compile(
				`<Button class="large" disabled />
				<style>Button.large[disabled]:not(.small) { color: red }</style>`,
				{ ...options, fragments, cssHash: () => 'svelte-xyz' }
			);
			const template = js.code.split('export default')[0];
			assert.include(template, 'svelte-xyz:Button');
			assert.include(template, 'data-svelte-0');
			assert.include(template, 'data-svelte-1');
			assert.notInclude(template, 'data-svelte-2');
			assert.notInclude(template, 'large');
			assert.notInclude(js.code, '$.css_match');
			assert.match(js.code, /\$\.css_props\(\w+, null\);/);
		});
	}

	it('only evaluates the dynamic predicates at runtime', () => {
		const { js } = compile(
			`<script>let { disabled } = $props();</script>
			<Button class="large" {disabled} />
			<style>Button.large[disabled] { color: red }</style>`,
			options
		);
		assert.include(js.code, 'data-svelte-0=""');
		assert.include(js.code, "'data-svelte-1': $.css_match");
		assert.lengthOf(js.code.match(/\$\.css_match/g) ?? [], 1);
	});
});

describe('component root filters', () => {
	it('treats > * as the rendered roots and preserves subsequent combinators', () => {
		const css = (selector: string) =>
			compile(`<Button /><style>${selector} { color: red }</style>`, {
				...options,
				cssHash: () => 'svelte-xyz'
			}).css!.code;
		assert.equal(css('Button > *'), css('Button'));
		assert.include(css('Button > :disabled'), ':disabled');
		assert.include(css('Button > :hover > strong'), ':hover > strong');
		assert.equal(css('Button>[data-active]'), css('Button > [data-active]'));
	});
});

describe('component pseudo selectors', () => {
	for (const pseudo of [
		':disabled',
		':hover',
		':focus-visible',
		'::before',
		':not(:disabled)',
		':is(:hover, :focus)'
	]) {
		it(`requires > before ${pseudo}`, () => {
			for (const selector of ['Button', '&']) {
				const rule = `${selector}${pseudo} { color: red }`;
				const css = selector === '&' ? `Button { ${rule} }` : rule;
				expect(() => compile(`<Button /><style>${css}</style>`, options)).toThrowError(
					expect.objectContaining({
						code: 'css_component_root_selector',
						message: expect.stringContaining(`${selector} > ${pseudo}`)
					})
				);
			}
		});
	}
});

describe('component descendants', () => {
	for (const selector of [
		'List Item',
		'List Missing',
		'List:has(Item)',
		'List:has(> Missing)',
		'List { Item { color: red } }'
	]) {
		it(`warns without wrapping unrelated components for ${selector}`, () => {
			const rule = selector.includes('{') ? selector : `${selector} { color: red }`;
			const { warnings, js } = compile(`<List /><Item /><style>${rule}</style>`, options);
			assert.deepEqual(
				warnings.map((w) => w.code),
				['css_unused_selector']
			);
			assert.notInclude(js.code, 'svelte-css-wrapper');
		});
	}
});

describe('component selector expansion', () => {
	for (const generate of ['client', 'server'] as const) {
		for (const dev of [false, true]) {
			for (const css of ['external', 'injected'] as const) {
				it(`rejects excessive expansion (${generate}, dev=${dev}, css=${css})`, () => {
					for (const depth of [12, 40]) {
						expect(() =>
							compile(component(depth), { ...options, generate, dev, css })
						).toThrowError(expect.objectContaining({ code: 'css_selector_expansion_limit' }));
					}
				});
			}
		}
	}

	it('shares the expansion budget between sibling rules', () => {
		const source = component(8).replace(/Button \{ .* \}/, (rule) => rule.repeat(12));
		expect(() => compile(source, options)).toThrowError(
			expect.objectContaining({ code: 'css_selector_expansion_limit' })
		);
	});

	it('allows deep nesting without selector-list expansion', () => {
		const { css } = compile(component(40, '&'), options);
		assert.include(css!.code, 'color: red');
		assert.isBelow(css!.code.length, 50_000);
	});

	it('preserves ordinary mixed nested selector lists', () => {
		const { css } = compile(component(2), options);
		assert.include(css!.code, ':is(:scope');
		assert.include(css!.code, 'color: red');
	});
});

describe('component selector analysis budget', () => {
	function source(instances: number, styles: string) {
		return `<script>let { disabled } = $props();</script>
			${'<Button {disabled}/>'.repeat(instances)}<style>${styles}</style>`;
	}

	const repeated = source(160, `${'Button[disabled],'.repeat(159)}Button[disabled] { color: red }`);

	for (const generate of ['client', 'server', false] as const) {
		for (const dev of [false, true]) {
			for (const css of ['external', 'injected'] as const) {
				it(`rejects marker fan-out during analysis (${generate}, dev=${dev}, css=${css})`, () => {
					expect(() => compile(repeated, { ...options, generate, dev, css })).toThrowError(
						expect.objectContaining({ code: 'css_component_selector_limit' })
					);
				});
			}
		}
	}

	for (const [name, input] of [
		['sibling rules', source(160, 'Button[disabled] { color: red }'.repeat(160))],
		['compound predicates', source(160, `Button${'[disabled]'.repeat(160)} { color: red }`)],
		['nested selectors', source(160, `Button { ${'&[disabled] { color: red }'.repeat(160)} }`)],
		[
			'alternative selectors',
			source(160, `:is(${'Button[disabled],'.repeat(159)}Button[disabled]) { color: red }`)
		],
		['marker-free associations', source(1100, `${'Button,'.repeat(1099)}Button { color: red }`)],
		['long predicates', source(60, `Button[disabled="${'x'.repeat(20_000)}"] { color: red }`)]
	]) {
		it(`shares the budget across ${name}`, () => {
			expect(() => compile(input, { ...options, generate: false })).toThrowError(
				expect.objectContaining({ code: 'css_component_selector_limit' })
			);
		});
	}

	it('resets the budget between compilations', () => {
		const input = source(100, 'Button[disabled] { color: red }'.repeat(100));
		for (let i = 0; i < 3; i++) compile(input, { ...options, generate: false });
	});

	it('scales the budget with the stylesheet source length', () => {
		const styles = 'Button[disabled] { color: red }'.repeat(160);
		compile(source(160, `${styles}/*${'x'.repeat(250_000)}*/`), {
			...options,
			generate: false
		});
	});

	it('preserves ordinary markers', () => {
		const input = source(10, 'Button[disabled] { color: red }'.repeat(10));
		const first = compile(input, options);
		const second = compile(input, options);
		assert.equal(first.js.code, second.js.code);
		assert.equal(first.css!.code, second.css!.code);
		assert.lengthOf(first.js.code.match(/\$\.css_match/g) ?? [], 100);
	});
});
