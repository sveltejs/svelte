import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [show, other, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '0:0');
		assert.deepEqual(logs, ['count:0', 'other:0']);

		// Starts batch 2: Child pauses at `await 0`, resumes to run `count++` and
		// create `$effect`, then pauses at `await wait`
		show.click();
		await tick();

		assert.htmlEqual(output.innerHTML, '0:0');
		assert.deepEqual(logs, ['count:0', 'other:0']);

		// Unrelated batch 3 commits while batch 2 is still deferred:
		// must not trip the scheduled-effects invariant or prematurely run the `count` effect
		other.click();
		await tick();

		assert.htmlEqual(output.innerHTML, '0:1');
		assert.deepEqual(logs, ['count:0', 'other:0', 'other:1']);

		// Batch 2 finishes and commits `count = 1` and Child's effect
		resolve.click();
		await tick();

		assert.htmlEqual(output.innerHTML, '1:1');
		assert.deepEqual(logs, ['count:0', 'other:0', 'other:1', 'child', 'count:1']);
	}
});
