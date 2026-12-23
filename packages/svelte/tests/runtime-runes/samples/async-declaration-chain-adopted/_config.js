import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [fork, show, discard, first, second] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// Adopt the branch while the fork is waiting for b. The new batch
		// must not evaluate b until it has its own value for a.
		for (const button of [fork, first, show, discard]) {
			button.click();
			await tick();
		}
		assert.deepEqual(logs, [1, 2, 2]);

		// Leave the discarded fork's b pending.
		second.click();
		await tick();
		second.click();
		await tick();
		assert.deepEqual(logs, [1, 2, 2, 3]);
		assert.htmlEqual(output.innerHTML, '3');
	}
});
