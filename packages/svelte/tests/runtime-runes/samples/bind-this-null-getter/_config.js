import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.equal(output.textContent, 'literal,variable');

		flushSync(() => button.click());
		assert.equal(output.textContent, 'literal,variable');

		flushSync(() => button.click());
		assert.equal(output.textContent, 'literal,variable,literal,variable');
	}
});
