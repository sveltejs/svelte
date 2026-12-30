import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const root = /** @type {ShadowRoot} */ (target.querySelector('div')?.shadowRoot);
		const [form] = root.querySelectorAll('form');
		const [input] = root.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		input.value = 'edited';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		await tick();
		assert.equal(output.textContent, 'edited');

		form.reset();
		await tick();
		assert.equal(input.value, 'initial');
		assert.equal(output.textContent, 'initial');
	}
});
