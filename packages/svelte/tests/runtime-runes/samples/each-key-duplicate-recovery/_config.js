import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [replace, increment, remove] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.throws(() => flushSync(() => replace.click()), /each_key_duplicate/);

		// An unrelated update shouldn't retry the failed block.
		flushSync(() => increment.click());
		assert.equal(increment.textContent, '1');

		flushSync(() => remove.click());
		assert.htmlEqual(output.innerHTML, '<span>c</span>');
	}
});
