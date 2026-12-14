import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [a, b, toggle] = target.querySelectorAll('button');
		const [sum, list] = target.querySelectorAll('output');

		// The effect must track b even though the teardown already read it.
		assert.htmlEqual(sum.innerHTML, '0');
		flushSync(() => b.click());
		assert.htmlEqual(sum.innerHTML, '1');
		flushSync(() => a.click());
		assert.htmlEqual(sum.innerHTML, '3');
		flushSync(() => b.click());
		assert.htmlEqual(sum.innerHTML, '4');

		// Removing an item must not unsubscribe the block from shown.
		assert.equal(list.textContent, '123');
		flushSync(() => toggle.click());
		assert.equal(list.textContent, '23');
		flushSync(() => toggle.click());
		assert.equal(list.textContent, '123');
	}
});
