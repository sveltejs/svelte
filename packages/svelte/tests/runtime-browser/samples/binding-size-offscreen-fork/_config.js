import { flushSync } from 'svelte';
import { test } from '../../assert';
import { log } from './log.js';

export default test({
	mode: ['client'],
	compileOptions: {
		experimental: { async: true }
	},
	async test({ assert, target, waitUntil }) {
		const [create, increment, commit] = target.querySelectorAll('button');

		create.click();
		flushSync(() => increment.click());

		// nothing must be reported for an element that only exists in the uncommitted fork
		assert.deepEqual(log, []);

		commit.click();
		await waitUntil(() => log.length > 0);

		assert.equal(log[0], 120);
	}
});
