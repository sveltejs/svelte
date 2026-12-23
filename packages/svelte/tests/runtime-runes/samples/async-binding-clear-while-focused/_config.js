import { tick } from 'svelte';
import { test } from '../../test';

/**
 * @param {HTMLInputElement} input
 * @param {string} value
 */
function type(input, value) {
	input.value = value;
	input.dispatchEvent(new InputEvent('input', { bubbles: true }));
}

export default test({
	async test({ assert, target, instance }) {
		const input = /** @type {HTMLInputElement} */ (target.querySelector('input'));

		// resolve the initial search
		instance.resolve(0);
		await tick();

		input.focus();
		type(input, 'a');
		await tick();

		// clear the query programmatically while the search for "a" is still pending
		input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await tick();

		// the search for the cleared query resolves first, so its batch is merged into
		// the input's pending batch
		instance.resolve(2);
		await tick();
		instance.resolve(1);
		await tick();

		assert.equal(input.value, '');
		assert.htmlEqual(target.innerHTML, `<input> <p>type to search</p> <p>query: ""</p>`);
	}
});
