import { test } from '../../assert';
import { log } from './log.js';

export default test({
	async test({ assert, waitUntil }) {
		// bind:this is assigned before ResizeObserver delivers the initial dimensions
		await waitUntil(() => log.length === 3);

		assert.deepEqual(log, [
			[false, 0, 0],
			[true, 0, 0],
			[true, 100, 100]
		]);
	}
});
