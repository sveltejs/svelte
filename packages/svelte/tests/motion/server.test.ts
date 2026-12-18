// @vitest-environment node
import { assert, test } from 'vitest';
import { raf } from 'svelte/internal/client';
import { tweened } from 'svelte/motion';
import { get } from 'svelte/store';

test('a delayed zero-duration tween does not queue a frame during SSR', async () => {
	const size = tweened(0);
	const done = size.set(100, { duration: 0, delay: 100 });

	assert.equal(raf.tasks.size, 0);
	await done;
	assert.equal(get(size), 0);
});
