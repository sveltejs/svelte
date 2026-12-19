import { tick } from 'svelte';
import { test } from '../../test';

/** @param {HTMLInputElement} input @param {string} value */
function type(input, value) {
	input.value = value;
	input.dispatchEvent(new InputEvent('input', { bubbles: true }));
}

function save() {
	window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }));
}

export default test({
	async test({ assert, target, instance }) {
		await tick();
		const [input] = target.querySelectorAll('input');
		input.focus();

		type(input, 'a');
		await tick();
		type(input, 'ab');
		await tick();
		save();
		await tick();
		type(input, 'abc');
		await tick();
		save();
		await tick();

		// the `$effect` uppercases `a` once that batch renders, after a save merged in:
		// the save is newer than the typing, but the uppercased `a` is newer still
		for (const value of ['a', 'ab', 'A']) {
			instance.resolve(value);
			await tick();
			await tick();
			assert.equal(input.value, 'abc');
		}
	}
});
