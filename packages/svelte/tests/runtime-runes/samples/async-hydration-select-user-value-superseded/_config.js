import { tick } from 'svelte';
import { test } from '../../test';

/** @type {PromiseWithResolvers<string>} */
let deferred;

export default test({
	mode: ['hydrate'],

	server_props: {
		wait: () => 'ready'
	},

	get props() {
		return {
			wait: () => deferred.promise
		};
	},

	before_test() {
		deferred = Promise.withResolvers();

		for (const select of document.querySelectorAll('select')) {
			select.value = select.id === 'live' ? 'b' : '2';
		}
	},

	async test({ assert, target }) {
		const [live] = target.querySelectorAll('select');
		const [output] = target.querySelectorAll('output');

		// the handler is already listening, while the value is still waiting for `title`
		await tick();
		live.value = 'c';
		live.dispatchEvent(new Event('change', { bubbles: true }));
		await tick();

		deferred.resolve('ready');
		await tick();
		await tick();
		await tick();

		// neither `[]` nor `null` says that the options are going to be strings
		assert.equal(output.textContent, '[["c"],[],null]');
		assert.equal(live.value, 'c');
	}
});
