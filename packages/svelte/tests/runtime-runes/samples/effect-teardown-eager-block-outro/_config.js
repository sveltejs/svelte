import { flushSync, tick } from 'svelte';
import { raf } from '../../../animation-helpers';
import { test } from '../../test';

// An outro that starts while a block re-runs eagerly ends after the flush. Its teardown sees the view from when it
// started: the earlier write to `other` applies, the write to `count` is reverted, and `late` was written afterwards
export default test({
	mode: ['client'],

	async test({ assert, target, logs }) {
		const [increment, late] = target.querySelectorAll('button');

		flushSync(() => increment.click());
		await tick();

		flushSync(() => late.click());
		raf.tick(200);
		await tick();

		assert.deepEqual(logs, ['count=0 other=1 show=false late=2']);
	}
});
