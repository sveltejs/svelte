import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate'],

	async test({ assert, target }) {
		await tick();
		await tick();
		const inputs = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		assert.deepEqual(
			Array.from(inputs, (input) => input.checked),
			[true, true, true, false, false]
		);
		assert.equal(output.innerHTML, 'true true true false false');
	}
});
