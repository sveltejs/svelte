import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		assert.deepEqual(logs.splice(0), ['hello 0']);

		flushSync(() => button.click());

		assert.deepEqual(logs, []);
	}
});
