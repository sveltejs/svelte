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

		// writes only `dirty`, so it merges into the batch of `a`, the last one that wrote it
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

		// a clear is shown when the input shows it through a derived
		const name = target.querySelectorAll('input')[1];
		name.focus();
		type(name, 'x');
		await tick();
		name.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await tick();
		await tick();
		instance.resolve('x');
		await tick();
		await tick();
		assert.equal(name.value, '');
		assert.htmlEqual(target.querySelector('b')?.outerHTML ?? '', '<b></b>');
	}
});
