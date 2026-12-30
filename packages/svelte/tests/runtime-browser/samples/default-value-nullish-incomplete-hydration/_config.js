import { flushSync } from 'svelte';
import { test } from '../../assert';

/** Server-rendered inputs, there are none when mounting */
let inputs = /** @type {HTMLInputElement[]} */ ([]);

/**
 * @param {HTMLInputElement} input
 * @param {string} text
 */
function type(input, text) {
	input.focus();
	document.execCommand('insertText', false, text);
}

export default test({
	mode: ['hydrate'],

	before_test() {
		inputs = Array.from(document.querySelectorAll('input'));

		for (const input of inputs) {
			input.select();
			// incomplete, so `input.value` is an empty string
			type(input, '-');
		}
	},

	async test({ assert }) {
		// wait until the server-rendered defaults have been removed
		await Promise.resolve();

		for (const input of inputs) {
			assert.equal(input.validity.badInput, true);

			type(input, '3');
			flushSync();
			assert.equal(input.value, '-3');
			assert.equal(input.defaultValue, '');
		}
	}
});
