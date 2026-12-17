import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');

		flushSync(() => button.click());
		const [ref] = logs;
		assert.deepEqual(ref.deref(), { i: 0 });

		// Advance past the batch that wrote the first payload.
		flushSync(() => button.click());

		// WeakRef targets are kept alive until the end of the current job.
		await new Promise((resolve) => setTimeout(resolve, 0));
		setFlagsFromString('--expose-gc');
		const gc = runInNewContext('gc');
		setFlagsFromString('--no-expose-gc');
		gc();

		assert.equal(ref.deref(), undefined);
	}
});
