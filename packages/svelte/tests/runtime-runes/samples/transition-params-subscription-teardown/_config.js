import { flushSync } from 'svelte';
import { raf } from '../../../animation-helpers';
import { test } from '../../test';
import { counts, reset } from './store.js';

export default test({
	before_test() {
		reset();
	},

	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		assert.ok(button);

		flushSync(() => button.click());
		assert.deepEqual(counts, { subscribes: 1, unsubscribes: 0 });

		flushSync(() => button.click());
		raf.tick(400);
		assert.deepEqual(counts, { subscribes: 1, unsubscribes: 1 });
	}
});
