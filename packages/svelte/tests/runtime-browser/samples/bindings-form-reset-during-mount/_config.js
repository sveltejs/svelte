import { tick } from 'svelte';
import { test } from '../../assert';

export default test({
	// the form is only reset during mount if the elements are created on the client
	mode: ['client'],
	async test({ assert, target }) {
		const [input] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		await tick();
		assert.equal(input.value, 'initial');
		assert.equal(output.textContent, 'initial');
	}
});
