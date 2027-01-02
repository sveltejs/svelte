import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [input] = target.querySelectorAll('input');

		assert.equal(input.autofocus, true);

		button.click();
		flushSync();
		assert.equal(input.autofocus, false);
		assert.equal(input.hasAttribute('autofocus'), false);

		button.click();
		flushSync();
		assert.equal(input.autofocus, true);
		assert.equal(input.hasAttribute('autofocus'), true);
	}
});
