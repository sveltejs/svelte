import { flushSync } from 'svelte';
import { vi } from 'vitest';
import { test } from '../../test';

export default test({
	test({ assert, target, logs }) {
		const [start, stop] = target.querySelectorAll('button');
		vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
		try {
			flushSync(() => start.click());
			assert.deepEqual(logs, []);
			vi.advanceTimersToNextFrame();
			vi.advanceTimersToNextFrame();
			assert.deepEqual(logs, [16, 32]);

			stop.click();
			vi.advanceTimersToNextFrame();
			assert.deepEqual(logs, [16, 32]);
		} finally {
			vi.useRealTimers();
		}
	}
});
