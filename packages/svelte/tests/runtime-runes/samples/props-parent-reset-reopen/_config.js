import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const toggle = /** @type {HTMLButtonElement} */ (target.querySelector('.toggle'));
		const edit = /** @type {HTMLButtonElement} */ (target.querySelector('.name'));

		assert.htmlEqual(edit?.textContent ?? '', 'Alice');

		flushSync(() => {
			edit.click();
		});
		assert.htmlEqual(target.querySelector('.name')?.textContent ?? '', 'Bob');

		flushSync(() => {
			toggle.click();
		});
		flushSync(() => {
			toggle.click();
		});

		assert.htmlEqual(target.querySelector('.name')?.textContent ?? '', 'Alice');
	}
});
