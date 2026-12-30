import { tick } from 'svelte';
import { test } from '../../test';

const deferred = () => /** @type {PromiseWithResolvers<string>} */ (Promise.withResolvers());

const fast = deferred();
const slow = deferred();
const items = deferred();

export default test({
	mode: ['hydrate'],
	server_props: { fast: 'fast', slow: 'slow', items: new Promise(() => {}) },
	ssrHtml: '<p>slow</p> pending',
	props: { fast: fast.promise, slow: slow.promise, items: items.promise },

	async test({ assert, target }) {
		fast.resolve('fast');
		await tick();
		assert.htmlEqual(target.innerHTML, '<p>slow</p> pending');

		items.resolve('items');
		await tick();
		assert.htmlEqual(target.innerHTML, '<p>slow</p> items');

		// The batch that hydrated the block commits last. It must not show the pending branch again
		slow.resolve('slow');
		await tick();
		assert.htmlEqual(target.innerHTML, '<p>slow</p> items');
	}
});
