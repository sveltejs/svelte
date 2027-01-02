import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();

		const [batch_b, batch_a, pc1, batch3, pc2, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '<span>loading a</span><span>loading b</span>');
		assert.deepEqual(logs, []);

		// Update `b` and `c` inside pending boundary B -> commits immediately, clears `current`,
		// moves to front, and stays linked waiting on `load_b(1)` and `pc1`/`pc2`
		batch_b.click();
		await tick();

		// Update `a` inside pending boundary A -> commits immediately, clears `current`,
		// moves in front of `batch_b`, and stays linked waiting on `load_a(1)`
		batch_a.click();
		await tick();

		// Resume `batch_b`'s save() continuation: creates a new `$effect` while
		// `active_reaction` is non-null, then suspends on `pc2`
		pc1.click();
		await tick();

		assert.deepEqual(logs, []);

		// Batch 3 updates `a` and `b` (aborting both `batch_a` and `batch_b`),
		// merging batch3 -> batch_b -> batch_a via `merge_requests`
		batch3.click();
		await tick();

		// Resolve `pc2` while `last_processed === batch_a.id`: `c` resolves to `'same'`
		// (unchanged), so `batch_a` commits and clears `signal_c` without revalidating
		pc2.click();
		await tick();

		// Resolve `pa2` and `pb2` to reveal both boundaries: the effect created in `batch_b`
		// must have been preserved across `#merge` and run once boundary B reveals
		resolve.click();
		await tick();

		assert.htmlEqual(output.innerHTML, '<span>a2</span><span>b2</span><span>same</span>');
		assert.deepEqual(logs, ['created effect ran']);
	}
});
