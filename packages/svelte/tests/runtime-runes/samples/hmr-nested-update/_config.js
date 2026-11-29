import { flushSync } from 'svelte';
import { HMR } from 'svelte/internal/client';
import { test } from '../../test';

/** @param {string} name */
async function load(name) {
	const mod = await import(/* @vite-ignore */ `./_output/client/${name}.svelte.js`);
	return mod.default;
}

export default test({
	mode: ['client'],

	compileOptions: {
		dev: true,
		hmr: true
	},

	html: `<p>parent v1</p><p>child v1</p>`,

	async test({ assert, target }) {
		const main = await load('main');
		const child = await load('Child');
		const child2 = await load('Child2');
		const child3 = await load('Child3');
		const main2 = await load('main2');

		child[HMR].update(child2);
		flushSync();
		assert.htmlEqual(target.innerHTML, `<p>parent v1</p><p>child v2</p>`);

		// the new parent imports the new version of the child
		main[HMR].update(main2);
		flushSync();
		assert.htmlEqual(target.innerHTML, `<p>parent v2</p><p>child v2</p>`);

		child2[HMR].update(child3);
		flushSync();
		assert.htmlEqual(target.innerHTML, `<p>parent v2</p><p>child v3</p>`);
	}
});
