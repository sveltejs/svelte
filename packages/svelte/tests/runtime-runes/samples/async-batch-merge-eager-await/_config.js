import { tick } from 'svelte';
import { test } from '../../test';

// The states of an `{#await promise}` are selected in batches of their own, so its run
// remains valid (and its request in flight) if the batch it ran in is merged into an earlier one
export default test({
	async test({ assert, target, logs }) {
		await tick();
		const [start, load, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'data-0');

		// never resolves
		start.click();
		await tick();

		// the effect writes `id` and `shared` in a new batch, which the pending one takes over
		load.click();
		await tick();
		await tick();
		assert.deepEqual(logs, ['load', 0, 'aborted', 0, 'load', 1]);
		assert.htmlEqual(output.innerHTML, 'loading');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'data-1');
		assert.deepEqual(logs, ['load', 0, 'aborted', 0, 'load', 1]);
	}
});
