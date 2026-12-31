import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [pick, reset] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => pick.click());
		assert.htmlEqual(output.innerHTML, 'banana b last');

		flushSync(() => reset.click());
		assert.htmlEqual(output.innerHTML, 'none b last');
	}
});
