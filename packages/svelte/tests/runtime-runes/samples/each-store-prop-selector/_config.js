import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [append, filter] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// The store selects the rows, but the rows come from an ordinary array.
		logs.length = 0;
		flushSync(() => append.click());
		assert.htmlEqual(output.innerHTML, '<b>1</b><b>2</b>');
		assert.deepEqual(logs, [2]);

		logs.length = 0;
		flushSync(() => filter.click());
		assert.htmlEqual(output.innerHTML, '<b>1</b>');
		assert.deepEqual(logs, []);
	}
});
