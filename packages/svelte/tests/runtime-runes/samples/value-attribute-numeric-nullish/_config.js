import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [set_2, set_null, set_undefined] = target.querySelectorAll('button');
		const elements = target.querySelectorAll('progress, meter, li');

		assert.equal(elements.length, 7);

		/** @param {string | null} expected */
		const check = (expected) => {
			for (const element of elements) {
				assert.equal(element.getAttribute('value'), expected);
			}
		};

		check(null);

		for (const reset of [set_null, set_undefined]) {
			flushSync(() => set_2.click());
			check('2');

			// `value="0"` would e.g. show an empty progress bar instead of an indeterminate one
			flushSync(() => reset.click());
			check(null);
		}
	}
});
