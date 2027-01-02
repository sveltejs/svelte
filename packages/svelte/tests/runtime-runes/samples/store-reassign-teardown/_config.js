import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [toggle] = target.querySelectorAll('button');
		assert.deepEqual(logs.splice(0), ['start', 1, 'open', 1]);

		flushSync(() => toggle.click());
		assert.deepEqual(logs.splice(0), ['stop', 1, 'close', 1]);

		flushSync(() => toggle.click());
		assert.deepEqual(logs, ['start', 2, 'open', 2]);
	}
});
