import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const root = /** @type {ShadowRoot} */ (target.querySelector('div')?.shadowRoot);
		const [input] = root.querySelectorAll('input');
		const [output] = root.querySelectorAll('output');

		await tick();
		assert.equal(input.value, 'initial');
		assert.equal(output.textContent, 'initial');
	}
});
