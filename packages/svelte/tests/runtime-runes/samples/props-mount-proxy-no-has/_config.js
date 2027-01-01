import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	test({ assert, target }) {
		const update = /** @type {HTMLButtonElement} */ (target.querySelector('.update'));

		assert.htmlEqual(target.querySelector('.label')?.textContent ?? '', 'hello');

		flushSync(() => {
			update.click();
		});
		assert.htmlEqual(target.querySelector('.label')?.textContent ?? '', 'updated');
	}
});
