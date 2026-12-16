import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');

		flushSync(() => button.click());
		flushSync(() => button.click());

		assert.deepEqual(logs, ['run', 0, 'cleanup']);
	}
});
