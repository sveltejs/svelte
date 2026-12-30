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

		// resolve initial search (0)
		instance.resolve(0);
		await tick();

		// type "a" (1), then "ab" (2), then clear with Escape (3) while earlier searches are pending
		input.focus();
		type(input, 'a');
		await tick();
		type(input, 'ab');
		await tick();
		input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await tick();

		// cleared search (3) resolves first and merges through "ab" (2) into "a" (1)
		instance.resolve(3);
		await tick();
		instance.resolve(2);
		await tick();
		instance.resolve(1);
		await tick();

		assert.equal(input.value, '');
		assert.htmlEqual(target.innerHTML, `<input> <p>type to search</p> <p>query: ""</p>`);
	}
});
