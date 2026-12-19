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

		// writes only `dirty`, which the input reads through `draft`, so it merges into
		// the batch of `a`, which shows older text than the input
		target.querySelector('button')?.click();
		await tick();
		await tick();

		instance.resolve('a');
		await tick();
		await tick();
		assert.equal(input.value, 'ab');

		instance.resolve('ab');
		await tick();
		await tick();
		assert.equal(input.value, 'ab');
		assert.htmlEqual(target.querySelector('p')?.outerHTML ?? '', '<p>ab</p>');
	}
});
