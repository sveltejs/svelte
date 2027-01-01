import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [disconnect, reload, update] = target.querySelectorAll('button');

		flushSync(() => disconnect.click());
		assert.equal(target.querySelector('p'), null);

		// the override expires, so the variable is back at the store without an assignment
		flushSync(() => reload.click());
		flushSync(() => update.click());
		assert.equal(target.querySelector('p')?.textContent, '2');
	}
});
