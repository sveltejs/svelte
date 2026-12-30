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

		// type "a" (1), "ab" (2), backspace to "a" (3) while all are pending
		input.focus();
		type(input, 'a');
		await tick();
		type(input, 'ab');
		await tick();
		type(input, 'a');
		await tick();

		// "ab" (2) resolves first and merges into "a" (1), committing "ab" while "a" (3) is still pending
		instance.resolve(2);
		await tick();
		assert.equal(input.value, 'a');

		instance.resolve(1);
		await tick();
		assert.equal(input.value, 'a');

		// final "a" (3) resolves
		instance.resolve(3);
		await tick();
		assert.equal(input.value, 'a');
		assert.htmlEqual(target.innerHTML, `<input> <p>a</p> <p>query: "a"</p>`);
	}
});
