import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [input] = target.querySelectorAll('input');
		input.focus();

		// `n` is null until the `$effect.pre` corrects it, and the getter can't read it then
		input.value = '';
		input.dispatchEvent(new InputEvent('input', { bubbles: true }));
		await tick();
		await tick();

		assert.equal(input.value, '0.00');
	}
});
