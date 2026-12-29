import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	skip_mode: ['client'],

	test({ assert, target, hydrate }) {
		const [form, late] = target.querySelectorAll('form');
		const [p] = target.querySelectorAll('p');

		/** @param {HTMLFormElement} form */
		const inputs = (form) => /** @type {HTMLInputElement[]} */ (Array.from(form.elements));

		for (const input of inputs(form)) {
			input.setSelectionRange(0, 6);
		}

		hydrate();
		flushSync();

		// hydration must not look like an edit...
		assert.equal(p.textContent, 'Vacuum 0');

		// ...or affect the value or the selection...
		for (const [i, input] of inputs(form).entries()) {
			assert.equal(input.value, 'Vacuum', `value ${i}`);
			assert.deepEqual([input.selectionStart, input.selectionEnd], [0, 6], `selection ${i}`);

			// ...but the server-rendered `value` must not become the default
			assert.equal(input.defaultValue, '', `default ${i}`);
		}

		// a default that is set right after hydration only affects the default
		for (const [i, input] of inputs(late).entries()) {
			assert.equal(input.value, 'Vacuum', `late value ${i}`);
			assert.equal(input.defaultValue, 'late', `late default ${i}`);
		}

		form.reset();
		assert.deepEqual(
			inputs(form).map((input) => input.value),
			Array(12).fill('')
		);
	}
});
