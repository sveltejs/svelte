import { tick } from 'svelte';
import { test } from '../../test';

// Like `async-batch-merge-await-reselect`, for other orders in which the batches and the request can finish
export default test({
	async test({ assert, target }) {
		await tick();

		const [a, c_cached, request, a_cached, c_request, resolve_a, resolve_c, respond] =
			target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const [p] = target.querySelectorAll('p');

		/** @param {HTMLButtonElement[]} buttons */
		async function click(...buttons) {
			for (const button of buttons) {
				button.click();
				await tick();
			}
		}

		// the state ends up in the second batch, which is merged into the first one. That one never ran the block
		await click(a, c_cached, request, respond, resolve_c, resolve_a);
		assert.htmlEqual(p.innerHTML, '1 1 3');
		assert.htmlEqual(output.innerHTML, 'data-1 3');

		// the batch with the cached value commits after the request failed, but before the batch of the request
		await click(a_cached, c_request, respond, resolve_a, resolve_c);
		assert.htmlEqual(p.innerHTML, '2 2 3');
		assert.htmlEqual(output.innerHTML, 'error-3 3');
	}
});
