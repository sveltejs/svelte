import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [reset, reset_and_read, change, assign] = target.querySelectorAll('button');
		const [p] = target.querySelectorAll('p');
		assert.deepEqual(logs.splice(0), ['open', 1]);

		// the template subscribes again before the cleanup runs
		flushSync(() => reset.click());
		assert.deepEqual(logs.splice(0), ['close', 1, 'open', 2]);
		assert.htmlEqual(p.innerHTML, '2');

		flushSync(() => reset_and_read.click());
		assert.deepEqual(logs.splice(0), ['read', 3, 'close', 2, 'open', 3]);
		assert.htmlEqual(p.innerHTML, '3');

		flushSync(() => change.click());
		assert.deepEqual(logs.splice(0), ['close', 3, 'open', 100]);
		assert.htmlEqual(p.innerHTML, '100');

		flushSync(() => reset.click());
		logs.length = 0;

		// a store assigned in the cleanup is visible there
		flushSync(() => assign.click());
		assert.deepEqual(logs.slice(0, 2), ['close', 100]);
	}
});
