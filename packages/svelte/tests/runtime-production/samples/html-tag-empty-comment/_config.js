import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	test({ assert, target }) {
		const [output] = target.querySelectorAll('output');
		const [button] = target.querySelectorAll('button');

		assert.htmlEqual(output.innerHTML, '<p>a</p><p>b</p> !');

		flushSync(() => button.click());
		assert.htmlEqual(output.innerHTML, '<p>c</p> !');
	}
});
