import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [, input] = target.querySelectorAll('input');
		input.focus();

		// the handler removes the state that the focused input's binding reads
		input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }));
		await tick();

		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, 'div Backspace, window Backspace|1');
	}
});
