import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, window, logs }) {
		const [button] = target.querySelectorAll('button');
		const head = window.document.head;
		assert.htmlEqual(head.innerHTML, '<meta name="one"><meta name="two">');

		flushSync(() => button.click());
		assert.htmlEqual(head.innerHTML, '');
		assert.deepEqual(logs, [false]);
	}
});
