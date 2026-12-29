import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		flushSync(() => button.click());

		// the second effect causes the removal, so only its write is reverted
		assert.deepEqual(logs, ['a 1, b 0']);
	}
});
