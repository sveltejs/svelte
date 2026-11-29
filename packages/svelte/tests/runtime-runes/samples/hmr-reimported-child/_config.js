import { flushSync } from 'svelte';
import { HMR } from 'svelte/internal/client';
import { test } from '../../test';

export default test({
	mode: ['client'],
	compileOptions: {
		dev: true,
		hmr: true
	},

	async test({ assert, target }) {
		// Hide the paths from Vite so these imports happen after compilation.
		/** @param {string} name */
		const load = async (name) =>
			(await import(/* @vite-ignore */ `./_output/client/${name}.svelte.js`)).default;
		const Parent = await load('main');
		const Parent2 = await load('updated');
		const Child = await load('Child');
		const Child2 = await load('Child2');
		const Child3 = await load('Child3');

		const content = () => {
			const [output] = target.querySelectorAll('output');
			return output.innerHTML;
		};
		assert.htmlEqual(content(), 'parent v1 <p>child v1</p>');

		flushSync(() => Child[HMR].update(Child2));
		assert.htmlEqual(content(), 'parent v1 <p>child v2</p>');

		// The new parent imports the latest child wrapper rather than the original one.
		flushSync(() => Parent[HMR].update(Parent2));
		assert.htmlEqual(content(), 'parent v2 <p>child v2</p>');

		flushSync(() => Child2[HMR].update(Child3));
		assert.htmlEqual(content(), 'parent v2 <p>child v3</p>');

		// Updates through both the newest and original records use the same source.
		flushSync(() => Child3[HMR].update(Child));
		assert.htmlEqual(content(), 'parent v2 <p>child v1</p>');
		flushSync(() => Child[HMR].update(Child3));
		assert.htmlEqual(content(), 'parent v2 <p>child v3</p>');

		const [toggle] = target.querySelectorAll('button');
		flushSync(() => toggle.click());
		assert.htmlEqual(content(), 'parent v2');
		flushSync(() => toggle.click());
		assert.htmlEqual(content(), 'parent v2 <p>child v3</p>');
	}
});
