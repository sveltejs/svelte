import { test } from '../../assert';
import { log } from './log.js';

export default test({
	mode: ['client'],
	compileOptions: {
		experimental: { async: true }
	},
	async test({ assert, target, waitUntil }) {
		target.querySelector('button')?.click();
		await waitUntil(() => log.length > 1);

		// the offscreen element must not be measured before its branch is shown
		assert.deepEqual(log.slice(0, 2), ['resolving', 120]);
	}
});
