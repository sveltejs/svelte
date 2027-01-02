import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [clear, preselect, toggle, replace, restore] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const [b, , , c] = target.querySelectorAll('input');

		flushSync(() => toggle.click());
		flushSync(() => replace.click());
		flushSync(() => restore.click());
		flushSync(() => c.click());
		assert.htmlEqual(output.innerHTML, 'a,b,c');

		flushSync(() => clear.click());
		flushSync(() => preselect.click());
		flushSync(() => c.click());
		assert.htmlEqual(output.innerHTML, 'a,c');

		flushSync(() => toggle.click());
		const [, a, other] = target.querySelectorAll('input');
		flushSync(() => a.click());
		assert.equal(other.checked, false);
		assert.htmlEqual(output.innerHTML, 'c');

		flushSync(() => toggle.click());
		flushSync(() => preselect.click());
		flushSync(() => b.click());
		assert.htmlEqual(output.innerHTML, 'a,b,c');
	}
});
