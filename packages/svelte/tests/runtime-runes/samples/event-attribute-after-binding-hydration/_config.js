import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	skip_mode: ['client'],

	test({ assert, target, hydrate, logs }) {
		const input = /** @type {HTMLInputElement} */ (target.querySelector('input'));

		// simulate the input being filled in before hydration
		input.focus();
		input.value = '123456';
		input.dispatchEvent(new window.Event('input'));

		hydrate();
		flushSync();

		// `bind:value` blurs the input while it is initialised. The handler must
		// already be attached at that point, and run after `bind:focused`
		assert.deepEqual(logs, ['blur', false]);
	}
});
