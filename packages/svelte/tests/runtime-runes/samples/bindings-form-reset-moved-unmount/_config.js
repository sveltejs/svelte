import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const root = /** @type {ShadowRoot} */ (target.querySelector('div')?.shadowRoot);
		const [form] = root.querySelectorAll('form');
		const [input] = root.querySelectorAll('input');
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		input.value = 'edited';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		await tick();
		assert.equal(output.textContent, 'edited');

		// this must not remove the listener that the moved form relies on
		button.click();
		await tick();
		assert.equal(root.querySelector('p'), null);

		form.reset();
		await tick();
		assert.equal(input.value, 'initial');
		assert.equal(output.textContent, 'initial');
	}
});
