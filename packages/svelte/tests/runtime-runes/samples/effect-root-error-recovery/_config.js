import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [observe, break_it, restore, increment] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => observe.click());
		assert.htmlEqual(output.innerHTML, 'x = 0, effect saw 0');
		assert.throws(() => flushSync(() => break_it.click()), /Cannot read properties of undefined/);
		flushSync(() => restore.click());
		flushSync(() => increment.click());
		flushSync(() => increment.click());
		assert.htmlEqual(output.innerHTML, 'x = 3, effect saw 3');
	}
});
