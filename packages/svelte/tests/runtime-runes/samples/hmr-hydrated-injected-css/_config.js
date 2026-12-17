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

	async test({ assert, window }) {
		const main = await load('main');
		const main2 = await load('main2');

		const styles = () =>
			Array.from(window.document.head.querySelectorAll('style'), (style) => style.textContent);

		assert.equal(styles().length, 1);
		assert.include(styles()[0], 'color: red');

		cleanup_styles(hash);
		flushSync(() => main[HMR].update(main2));

		assert.equal(styles().length, 1);
		assert.include(styles()[0], 'color: blue');
	}
});
