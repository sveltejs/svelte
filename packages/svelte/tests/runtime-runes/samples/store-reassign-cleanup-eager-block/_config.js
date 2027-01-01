import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [reset] = target.querySelectorAll('button');
		assert.deepEqual(logs.splice(0), ['open', 1]);

		// the block updates right after the effect, before the next batch runs the cleanup
		flushSync(() => reset.click());
		assert.deepEqual(logs, ['close', 1, 'open', 2]);
	}
});
