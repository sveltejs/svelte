import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [a, b, c] = target.querySelectorAll('input');
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => b.click());
		assert.equal(a.isConnected, false);
		assert.htmlEqual(output.innerHTML, 'later,a,b');
		flushSync(() => button.click());
		flushSync(() => c.click());
		assert.htmlEqual(output.innerHTML, 'later,d,b,c');
	}
});
