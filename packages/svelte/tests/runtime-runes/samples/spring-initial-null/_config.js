import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, 'null');

		flushSync(() => button.click());

		assert.htmlEqual(output.innerHTML, '100');
	}
});
