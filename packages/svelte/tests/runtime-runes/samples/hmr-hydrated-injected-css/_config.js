import { flushSync } from 'svelte';
import { HMR, cleanup_styles } from 'svelte/internal/client';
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
		// separately rendered roots can each include the same styles
		document.head.insertAdjacentHTML(
			'beforeend',
			`<style id="${hash}">p.${hash} { color: red; }</style>`
		);
	},

	async test({ assert, window }) {
		const main = await load('main');
		const main2 = await load('main2');

		const { head } = window.document;
		const last = head.appendChild(window.document.createElement('style'));

		cleanup_styles(hash);
		flushSync(() => main[HMR].update(main2));

		for (const style of head.querySelectorAll(`#${hash}`)) {
			assert.include(style.textContent, 'color: blue');
		}

		assert.equal(head.lastElementChild, last);
	}
});
