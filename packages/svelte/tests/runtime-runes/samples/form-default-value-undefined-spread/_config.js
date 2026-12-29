import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const form = /** @type {HTMLFormElement} */ (target.querySelector('form'));

		const values = () =>
			Array.from(form.elements, (element) => /** @type {HTMLInputElement} */ (element).value);

		assert.deepEqual(values(), [...Array(6).fill('current'), 'checkbox']);

		// the server-rendered `value` must not become the default
		form.reset();
		assert.deepEqual(values(), [...Array(6).fill(''), 'checkbox']);
	}
});
