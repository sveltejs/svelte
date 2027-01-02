import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const set = /** @type {HTMLButtonElement} */ (target.querySelector('.set'));
		const toggle = /** @type {HTMLButtonElement} */ (target.querySelector('.toggle'));

		assert.htmlEqual(target.querySelector('.value')?.textContent ?? '', 'default');

		flushSync(() => {
			toggle.click();
		});
		flushSync(() => {
			set.click();
		});
		flushSync(() => {
			toggle.click();
		});

		assert.htmlEqual(target.querySelector('.value')?.textContent ?? '', 'parent');
	}
});
