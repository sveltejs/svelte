import { flushSync } from 'svelte';
import { HMR } from 'svelte/internal/client';
import { test } from '../../test';

/** @param {string} name */
async function load(name) {
	const mod = await import(/* @vite-ignore */ `./_output/client/${name}.svelte.js`);
	return mod.default;
}

export default test({
	mode: ['client', 'hydrate'],

	compileOptions: {
		dev: true,
		hmr: true,
		css: 'injected',
		cssHash: ({ css, hash }) => `svelte-${hash(css)}`
	},

	async test({ assert, window }) {
		const a = await load('A');
		const b = await load('B');
		const unused = await load('Unused');
		const blue = await load('Blue');
		const plain = await load('Plain');
		const { head } = window.document;

		// A CSS edit changes the hash, leaving B with the original stylesheet.
		flushSync(() => a[HMR].update(blue));
		assert.include(head.textContent, 'color: red');
		assert.include(head.textContent, 'color: blue');
		flushSync(() => blue[HMR].update(a));

		// A and B again share the same CSS. A markup-only edit can prune A's
		// rule without changing the hash, but B still needs it.
		flushSync(() => a[HMR].update(unused));
		assert.include(head.textContent, 'p.svelte-');
		assert.include(head.textContent, 'div.svelte-');

		// Removing B's style block retires the last user of the red styles.
		flushSync(() => unused[HMR].update(blue));
		flushSync(() => b[HMR].update(plain));
		assert.equal(head.querySelectorAll('style').length, 1);
		assert.include(head.textContent, 'color: blue');

		// Changing the hash again should replace the style in place.
		const style = head.querySelector('style');
		flushSync(() => blue[HMR].update(a));
		assert.equal(head.querySelector('style'), style);
		assert.equal(head.querySelectorAll('style').length, 1);
		assert.include(head.textContent, 'color: red');

		// Restore B for the next test mode.
		flushSync(() => plain[HMR].update(b));
	}
});
