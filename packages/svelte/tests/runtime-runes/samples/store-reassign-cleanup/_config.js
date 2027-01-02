import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [reset, reset_and_read] = target.querySelectorAll('button');
		const [p] = target.querySelectorAll('p');
		assert.deepEqual(logs.splice(0), ['open', 1]);

		// the template reads the new value before the cleanup runs
		flushSync(() => reset.click());
		assert.deepEqual(logs.splice(0), ['close', 1, 'open', 2]);
		assert.htmlEqual(p.innerHTML, '2');

		flushSync(() => reset_and_read.click());
		assert.deepEqual(logs.splice(0), ['read', 3, 'close', 2, 'open', 3]);
		assert.htmlEqual(p.innerHTML, '3');
	}
});
