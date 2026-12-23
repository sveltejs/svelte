import { test } from '../../test';

export default test({
	mode: ['client'],
	test({ assert, target }) {
		const button = /** @type {HTMLButtonElement} */ (target.querySelector('button'));

		assert.equal(button.hasAttribute('buttonconfig'), false);
		assert.equal(button.textContent, 'save');
	}
});
