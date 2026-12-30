import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const input = /** @type {HTMLInputElement} */ (target.querySelector('input'));

		input.focus();
		input.value = 'AbC';
		input.selectionStart = 2;
		input.selectionEnd = 2;
		input.dispatchEvent(new InputEvent('input', { bubbles: true }));
		await tick();

		assert.equal(input.value, 'ABC');
		assert.equal(input.selectionStart, 2);
		assert.equal(input.selectionEnd, 2);
		assert.htmlEqual(target.innerHTML, `<input> <p>ABC</p>`);
	}
});
