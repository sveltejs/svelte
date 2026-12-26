import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [toggle] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => toggle.click());
		assert.htmlEqual(output.innerHTML, '');

		flushSync(() => toggle.click());
		flushSync(() => toggle.click());
		assert.htmlEqual(output.innerHTML, '');
	}
});
