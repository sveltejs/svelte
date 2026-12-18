import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [input] = target.querySelectorAll('input');
		const [fieldset] = target.querySelectorAll('fieldset');
		const [output] = target.querySelectorAll('output');

		// Only the fieldset has an `elements` collection, but neither is a form.
		input.dispatchEvent(new Event('reset', { bubbles: true }));
		fieldset.dispatchEvent(new Event('reset', { bubbles: true }));
		await new Promise((resolve) => setTimeout(resolve));

		assert.equal(output.value, 'hello');

		// A form adopted from another window should still reset the binding.
		const iframe = fieldset.appendChild(document.createElement('iframe'));
		const form = /** @type {Document} */ (iframe.contentDocument).createElement('form');
		fieldset.appendChild(form).appendChild(input);
		form.reset();
		await new Promise((resolve) => setTimeout(resolve));

		assert.equal(output.value, '');
	}
});
