import { tick } from 'svelte';
import { first_batch } from '../../../../src/internal/client/reactivity/batch.js';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();
		const [start, show, restart, finish, reset] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// Merge on a shared write, then via an abort while the replacement is pending.
		let count = 0;
		for (const button of [show, restart]) {
			start.click();
			await tick();
			button.click();
			await tick();
			assert.htmlEqual(output.innerHTML, String(count));

			finish.click();
			await tick();
			assert.htmlEqual(output.innerHTML, String(++count));
			// A leftover batch would force even unrelated updates to use a batch-local view.
			assert.equal(first_batch, null);

			reset.click();
			await tick();
		}
	}
});
