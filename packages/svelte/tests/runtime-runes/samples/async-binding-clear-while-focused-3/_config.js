import { tick } from 'svelte';
import { test } from '../../test';

/**
 * @param {HTMLInputElement | HTMLTextAreaElement} input
 * @param {string} value
 */
function type(input, value) {
	input.value = value;
	input.dispatchEvent(new InputEvent('input', { bubbles: true }));
}

/** @param {HTMLElement} input */
function escape(input) {
	input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
}

export default test({
	async test({ assert, target, instance }) {
		const textarea = /** @type {HTMLTextAreaElement} */ (target.querySelector('textarea'));
		const input = /** @type {HTMLInputElement} */ (target.querySelector('input'));

		// resolve the initial searches (0, 1)
		instance.resolve(0);
		instance.resolve(1);
		await tick();

		textarea.focus();
		type(textarea, 'a');
		await tick();
		escape(textarea);
		await tick();

		// the cleared search resolves first and merges into the textarea's pending batch
		instance.resolve(3);
		await tick();
		instance.resolve(2);
		await tick();
		assert.equal(textarea.value, '');

		input.focus();
		type(input, '5');
		await tick();
		escape(input);
		await tick();

		instance.resolve(5);
		await tick();
		instance.resolve(4);
		await tick();
		assert.equal(input.value, '');
	}
});
