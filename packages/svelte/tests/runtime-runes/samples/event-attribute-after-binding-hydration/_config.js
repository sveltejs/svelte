import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	skip_mode: ['client'],

	test({ assert, target, hydrate, logs }) {
		const [input] = target.querySelectorAll('input');
		input.focus();
		input.value = '123456';
		input.dispatchEvent(new window.Event('input'));

		hydrate();
		flushSync();

		// bind:value triggers both events during hydration. The blur handler must see
		// updated focus, and both ancestor handlers must already be listening.
		assert.deepEqual(logs, ['blur', false, 'details', 'form']);
	}
});
