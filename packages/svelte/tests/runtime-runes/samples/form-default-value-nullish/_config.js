import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const form = /** @type {HTMLFormElement} */ (target.querySelector('form'));
		const [set, clear] = target.querySelectorAll('button');

		const values = () =>
			Array.from(form.elements, (element) => /** @type {HTMLInputElement} */ (element).value);

		assert.deepEqual(values(), ['', '', '', '', '', '', 'current']);

		flushSync(() => set.click());
		assert.deepEqual(values(), ['', '', 'default', 'default', '', 'default', 'current']);

		flushSync(() => clear.click());
		assert.deepEqual(values(), ['', '', '', '', '', '', 'current']);

		form.reset();
		assert.deepEqual(values(), ['', '', '', '', '', '', '']);
	}
});
