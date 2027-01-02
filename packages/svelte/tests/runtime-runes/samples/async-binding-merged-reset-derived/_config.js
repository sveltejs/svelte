import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, window }) {
		await tick();
		const [select] = target.querySelectorAll('select');
		const [output] = target.querySelectorAll('output');

		select.focus();
		select.value = 'a';
		select.dispatchEvent(new window.Event('change'));
		await tick();
		assert.equal(select.value, 'a');

		select.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await tick();
		assert.equal(output.textContent, '');
		assert.equal(select.value, '');
	}
});
