import { test } from '../../test';

export default test({
	mode: ['client'],
	test({ assert, target }) {
		const [element, button] = /** @type {NodeListOf<HTMLElement & { inner: HTMLInputElement }>} */ (
			target.querySelectorAll('native-override-element, button')
		);

		// overridden by the custom element, so the setter is used
		assert.equal(element.inner.accessKey, 'a');
		assert.equal(element.hasAttribute('accesskey'), false);
		assert.equal(button.inner.accessKey, 'b');
		assert.equal(button.hasAttribute('accesskey'), false);

		// inherited from the native element
		assert.equal(element.getAttribute('tabindex'), '-1');
		assert.equal(button.getAttribute('tabindex'), '-1');
	}
});
