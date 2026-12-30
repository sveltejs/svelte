import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [increment, append] = target.querySelectorAll('button');
		const [store, plain] = target.querySelectorAll('output');

		flushSync(() => increment.click());
		assert.htmlEqual(store.innerHTML, '<b>1</b> <i>1</i>');

		// Appending to an ordinary array should not re-render the first row.
		logs.length = 0;
		flushSync(() => append.click());
		assert.deepEqual(logs, [3]);
		assert.htmlEqual(plain.innerHTML, '<b>0</b><b>0</b> <i>0</i><i>0</i>');
	}
});
