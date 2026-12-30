import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	skip_mode: ['client'],

	test({ assert, target, hydrate, logs }) {
		const inputs = target.querySelectorAll('input');

		// simulate the inputs being filled in before hydration
		for (const input of inputs) {
			input.value = '123456';
			input.dispatchEvent(new window.Event('input'));
		}

		hydrate();
		flushSync();

		// the handlers must already be attached when the bindings of the children are initialised
		assert.deepEqual(logs, ['form', 'details']);
	}
});
