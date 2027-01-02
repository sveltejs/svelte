import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, window }) {
		await tick();
		const [input] = target.querySelectorAll('input');
		const [select] = target.querySelectorAll('select');
		const [a, ab] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		/** @param {string} value */
		async function type(value) {
			input.value = value;
			input.dispatchEvent(new InputEvent('input', { bubbles: true }));
			await tick();
		}

		/** @param {string} value */
		async function choose(value) {
			select.value = value;
			select.dispatchEvent(new window.Event('change'));
			await tick();
		}

		input.focus();
		await type('a');
		input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await tick();
		assert.equal(input.value, '');

		// A merge that only changes `dirty` must not let an old result overwrite a new edit.
		await type('a');
		input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
		await tick();
		await type('ab');
		input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
		await tick();
		a.click();
		await tick();
		assert.equal(output.textContent, 'a');
		assert.equal(input.value, 'ab');
		ab.click();
		await tick();

		// Restore the value from the first pending edit, not the latest one.
		select.focus();
		await choose('a');
		await choose('ab');
		select.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await tick();
		a.click();
		await tick();
		assert.equal(select.value, 'a');

		// The DOM changed even though the derived returns to its last committed value.
		await choose('ab');
		select.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await tick();
		a.click();
		await tick();
		assert.equal(select.value, 'a');

		// If another edit arrives before the reset resolves, that edit wins.
		await choose('ab');
		select.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await tick();
		await choose('ab');
		select.blur();
		a.click();
		await tick();
		assert.equal(select.value, 'ab');
		select.focus();
		ab.click();
		await tick();
		assert.equal(output.textContent, 'ab');
		assert.equal(select.value, 'ab');
	}
});
