import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],

	test({ assert, target, logs }) {
		const [unmount, preview] = target.querySelectorAll('button');

		flushSync(() => preview.click());
		assert.deepEqual(logs, ['start live', 'stop live']);

		// stopping the preview store assigns the live store back, but nothing would stop that one anymore
		flushSync(() => unmount.click());
		assert.deepEqual(logs, ['start live', 'stop live']);
	}
});
