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

	async test({ assert, target }) {
		const main = await load('main');
		const child = await load('Child');
		const child2 = await load('Child2');
		const child3 = await load('Child3');
		const main2 = await load('main2');

		const content = () => {
			const [output] = target.querySelectorAll('output');
			return output.innerHTML;
		};

		assert.htmlEqual(content(), 'parent v1 <p>child v1</p>');

		flushSync(() => child[HMR].update(child2));
		assert.htmlEqual(content(), 'parent v1 <p>child v2</p>');

		// the new parent imports the new version of the child
		flushSync(() => main[HMR].update(main2));
		assert.htmlEqual(content(), 'parent v2 <p>child v2</p>');

		flushSync(() => child2[HMR].update(child3));
		assert.htmlEqual(content(), 'parent v2 <p>child v3</p>');

		// updates through the newest and the original record reach the same source
		flushSync(() => child3[HMR].update(child));
		assert.htmlEqual(content(), 'parent v2 <p>child v1</p>');

		flushSync(() => child[HMR].update(child3));
		assert.htmlEqual(content(), 'parent v2 <p>child v3</p>');

		// a remounted child renders the latest version
		const [toggle] = target.querySelectorAll('button');

		flushSync(() => toggle.click());
		assert.htmlEqual(content(), 'parent v2');

		flushSync(() => toggle.click());
		assert.htmlEqual(content(), 'parent v2 <p>child v3</p>');
	}
});
