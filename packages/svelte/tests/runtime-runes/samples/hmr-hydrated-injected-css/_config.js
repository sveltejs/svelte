import { flushSync } from 'svelte';
import { HMR } from 'svelte/internal/client';
import { test } from '../../test';

const hash = 'svelte-hmr';

/** @param {string} name */
async function load(name) {
	const mod = await import(/* @vite-ignore */ `./_output/client/${name}.svelte.js`);
	return mod.default;
}

export default test({
	mode: ['hydrate'],

	compileOptions: {
		dev: true,
		hmr: true,
		css: 'injected',
		cssHash: () => hash
	},

	before_test() {
		// Simulate a second SSR root with slightly different CSS formatting.
		if (document.head.querySelector(`#${hash}`)) {
			document.head.insertAdjacentHTML(
				'beforeend',
				`<style id="${hash}">p.${hash} { color: red; }</style>`
			);
		}
	},

	async test({ assert, window }) {
		const main = await load('main');
		const main2 = await load('main2');

		const { head } = window.document;
		const styles = head.querySelectorAll(`#${hash}`);
		assert.equal(styles.length, 2);
		const between = window.document.createElement('style');
		head.insertBefore(between, styles[1]);

		flushSync(() => main[HMR].update(main2));

		for (const style of styles) {
			assert.include(style.textContent, 'color: blue');
		}

		assert.equal(between.previousElementSibling, styles[0]);
		assert.equal(between.nextElementSibling, styles[1]);
	}
});
