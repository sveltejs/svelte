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

		// the search for an older value finishes before the clear
		instance.resolve('a');
		await tick();
		await tick();

		input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await tick();
		await tick();
		instance.resolve('ab');
		await tick();
		await tick();

		assert.equal(input.value, '');
		assert.htmlEqual(target.querySelector('p')?.outerHTML ?? '', '<p></p>');
	}
});
