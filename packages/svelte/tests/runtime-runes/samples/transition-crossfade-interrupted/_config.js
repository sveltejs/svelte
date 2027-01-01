import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, raf, target, logs }) {
		const [button] = target.querySelectorAll('button');

		// move the element again before each crossfade has finished
		for (const time of [50, 100, 150, 200]) {
			flushSync(() => button.click());
			raf.tick(time);
		}

		assert.deepEqual(logs, []);
	}
});
