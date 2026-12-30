import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	skip_initial_flushSync: true,

	async test({ assert, target }) {
		const [input] = target.querySelectorAll('input');
		input.click();

		await tick();
		await tick();
		const [output] = target.querySelectorAll('output');

		assert.equal(input.checked, false);
		assert.equal(output.innerHTML, 'false');
	}
});
