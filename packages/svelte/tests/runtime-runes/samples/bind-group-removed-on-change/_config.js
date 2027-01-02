import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [a, b, c] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		flushSync(() => b.click());
		assert.equal(a.isConnected, false);
		assert.htmlEqual(output.innerHTML, 'later,a,b');

		flushSync(() => c.click());
		assert.htmlEqual(output.innerHTML, 'later,b,c');

		flushSync(() => b.click());
		assert.equal(target.querySelectorAll('input')[0].checked, false);
		assert.htmlEqual(output.innerHTML, 'later,c');
	}
});
