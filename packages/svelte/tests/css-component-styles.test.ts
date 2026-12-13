import { assert, describe, expect, it } from 'vitest';
import { compile, type CompileOptions } from 'svelte/compiler';

function component(depth: number, selector = '&, &, div') {
	return `<script>import Button from './Button.svelte';</script>
		<Button/><div></div>
		<style>Button { ${`${selector} { `.repeat(depth)}color: red;${'}'.repeat(depth)} }</style>`;
}

const options: CompileOptions = { experimental: { scopedComponentStyles: true } };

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
