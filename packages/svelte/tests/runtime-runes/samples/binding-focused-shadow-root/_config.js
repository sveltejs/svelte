import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const root = /** @type {ShadowRoot} */ (target.querySelector('div')?.shadowRoot);
		const [input] = root.querySelectorAll('input');
		const [output] = root.querySelectorAll('output');

		input.focus();
		await tick();
		assert.equal(output.textContent, 'true');

		input.blur();
		await tick();
		assert.equal(output.textContent, 'false');
	}
});
