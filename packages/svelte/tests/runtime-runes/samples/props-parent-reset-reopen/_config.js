import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const toggle = /** @type {HTMLButtonElement} */ (target.querySelector('.toggle'));
		const cases = ['.direct', '.mixed', '.dynamic-mixed'];

		for (const sel of cases) {
			const edit = /** @type {HTMLButtonElement} */ (target.querySelector(`${sel} .name`));
			assert.htmlEqual(edit?.textContent ?? '', 'Alice');

			flushSync(() => {
				edit.click();
			});
			assert.htmlEqual(target.querySelector(`${sel} .name`)?.textContent ?? '', 'Bob');
		}

		flushSync(() => {
			toggle.click();
		});
		flushSync(() => {
			toggle.click();
		});

		for (const sel of cases) {
			assert.htmlEqual(target.querySelector(`${sel} .name`)?.textContent ?? '', 'Alice');
		}
	}
});
