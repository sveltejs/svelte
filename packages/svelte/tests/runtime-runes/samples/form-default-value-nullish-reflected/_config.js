import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const form = /** @type {HTMLFormElement} */ (target.querySelector('form'));
		const [toggle] = target.querySelectorAll('button');

		const values = () =>
			Array.from(form.elements, (element) => /** @type {HTMLInputElement} */ (element).value);

		const expected = Array(10).fill('yes');

		flushSync();
		assert.deepEqual(values(), expected);

		// undefined -> null
		flushSync(() => toggle.click());
		assert.deepEqual(values(), expected);

		// null -> undefined
		flushSync(() => toggle.click());
		assert.deepEqual(values(), expected);
	}
});
