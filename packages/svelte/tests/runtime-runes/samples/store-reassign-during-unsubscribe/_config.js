import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [swap, disconnect] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => swap.click());
		assert.htmlEqual(output.innerHTML, 'B');
		assert.deepEqual(logs.splice(0), ['subscribe', 'switched to', 'B']);

		flushSync(() => disconnect.click());
		assert.deepEqual(logs, ['unsubscribe']);
	}
});
