import { flushSync } from 'svelte';
import { test } from '../../test';

// Re-selecting a branch schedules its effects for re-validation, but shouldn't
// postpone an attachment that doesn't depend on the writes that toggled it.
export default test({
	test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		logs.length = 0;
		flushSync(() => button.click());
		assert.deepEqual(logs, ['child', 1, 'parent', 1]);
	}
});
