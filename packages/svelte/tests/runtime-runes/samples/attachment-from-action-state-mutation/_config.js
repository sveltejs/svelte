import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [action, attachment] = target.querySelectorAll('output');

		assert.equal(action.textContent, 'action:0');
		assert.equal(attachment.textContent, 'attachment:0');

		flushSync(() => button.click());
		assert.equal(action.textContent, 'action:1');
		assert.equal(attachment.textContent, 'attachment:1');

		flushSync(() => button.click());
		assert.equal(action.textContent, 'action:2');
		assert.equal(attachment.textContent, 'attachment:2');
	}
});
