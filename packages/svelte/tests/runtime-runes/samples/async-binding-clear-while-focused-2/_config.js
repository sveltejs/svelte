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

/** @param {HTMLInputElement} input */
function escape(input) {
	input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
}

export default test({
	async test({ assert, target, instance }) {
		const input = /** @type {HTMLInputElement} */ (target.querySelector('input'));

		// resolve the initial search (0)
		instance.resolve(0);
		await tick();

		// type "a" (1), clear it (2), type "b" (3) before anything commits:
		// the older, cleared value must not overwrite "b"
		input.focus();
		type(input, 'a');
		await tick();
		escape(input);
		await tick();
		type(input, 'b');
		await tick();

		// the cleared query resolves first and merges into the input's batch for "a"
		instance.resolve(2);
		await tick();
		assert.equal(input.value, 'b');

		instance.resolve(1);
		await tick();
		assert.equal(input.value, 'b');

		instance.resolve(3);
		await tick();
		assert.equal(input.value, 'b');
		assert.htmlEqual(target.innerHTML, `<input> <p>b</p> <p>query: "b"</p>`);

		// type "a" (4), clear it (5), and let the search for "a" resolve first:
		// the clear is committed by its own batch afterwards
		type(input, 'ba');
		await tick();
		escape(input);
		await tick();

		instance.resolve(4);
		await tick();
		assert.equal(input.value, 'ba');

		instance.resolve(5);
		await tick();
		assert.equal(input.value, '');
		assert.htmlEqual(target.innerHTML, `<input> <p></p> <p>query: ""</p>`);
	}
});
