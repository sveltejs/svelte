import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');

		assert.throws(() => flushSync(() => button.click()), /Cannot read properties of null/);

		// in async mode, the update that the teardown is part of was already committed
		assert.deepEqual(logs, process.env.SVELTE_NO_ASYNC ? [] : ['mount inline']);
	}
});
