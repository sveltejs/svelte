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

		type(input, 'f');
		await tick();
		type(input, 'Fc');
		await tick();
		assert.equal(input.value, 'FC');

		// a rewrite made in code before the latest `input` event is not newer than what was typed
		instance.resolve('Fc');
		await tick();
		assert.equal(input.value, 'FC');

		for (const value of ['f', 'F', 'FC']) {
			instance.resolve(value);
			await tick();
		}

		assert.equal(input.value, 'FC');
		assert.htmlEqual(target.querySelector('p')?.outerHTML ?? '', '<p>FC</p>');
	}
});
