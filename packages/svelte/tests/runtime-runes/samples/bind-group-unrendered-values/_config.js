import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [a, b] = target.querySelectorAll('input');
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => {
			b.click();
			a.click();
		});
		assert.htmlEqual(output.innerHTML, 'c,a,b');

		flushSync(() => button.click());
		const c = target.querySelectorAll('input')[2];
		assert.equal(c.checked, true);

		flushSync(() => c.click());
		assert.htmlEqual(output.innerHTML, 'a,b');
	}
});
