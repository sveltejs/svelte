import { tick } from 'svelte';
import { test } from '../../test';

/** @param {HTMLInputElement} input @param {string} value */
function type(input, value) {
	input.value = value;
	input.dispatchEvent(new InputEvent('input', { bubbles: true }));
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
		type(input, 'abc');
		await tick();

		// the `$effect.pre` uppercases `a` while that batch renders, which is older than the input
		for (const value of ['a', 'ab', 'A']) {
			instance.resolve(value);
			await tick();
			await tick();
			assert.equal(input.value, 'abc');
		}
	}
});
