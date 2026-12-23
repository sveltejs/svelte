import { tick } from 'svelte';
import { test } from '../../test';

/**
 * @param {HTMLInputElement} input
 * @param {number} position
 * @param {string} key
 */
function type(input, position, key) {
	input.value = input.value.slice(0, position) + key + input.value.slice(position);
	input.setSelectionRange(position + 1, position + 1);
	input.dispatchEvent(new InputEvent('input', { bubbles: true }));
}

export default test({
	async test({ assert, target }) {
		await tick();
		const [input] = target.querySelectorAll('input');
		input.focus();

		type(input, 0, 'e');
		await tick();
		await tick();
		type(input, 1, 'b');
		await tick();
		await tick();
		await tick();

		// typing in the middle keeps the caret after the typed key
		type(input, 1, 'a');
		await tick();
		await tick();
		await tick();

		assert.equal(input.value, 'EAB');
		assert.equal(input.selectionStart, 2);
	}
});
