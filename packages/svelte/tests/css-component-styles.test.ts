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
