// @vitest-environment node
import { assert, test } from 'vitest';
import { raf } from 'svelte/internal/client';
import { tweened } from 'svelte/motion';
import { get } from 'svelte/store';

test('a delayed zero-duration tween does not queue a frame during SSR', async () => {
	const size = tweened(0);
	const done = size.set(100, { duration: 0, delay: 100 });

	assert.equal(raf.tasks.size, 0);
	assert.equal(get(size), 0);
	await done;
	assert.equal(get(size), 100);
});

test('delayed snaps during SSR only interrupt updates scheduled for later', async () => {
	const size = tweened(0, { duration: 0 });
	const values: number[] = [];
	const unsubscribe = size.subscribe((value) => values.push(value));

	const first = size.set(1, { delay: 100 });
	size.set(3, { delay: 300 }).then(() => size.set(4));
	const second = size.set(2, { delay: 200 });

	await second;
	assert.deepEqual(values, [0, 1, 2]);
	await first;
	unsubscribe();
});

test('an immediate reset supersedes a delayed zero-duration tween during SSR', async () => {
	const size = tweened(0, { duration: 0 });
	size.set(100, { delay: 100 }).then(() => size.set(200));
	await size.set(50);
	await Promise.resolve();
	assert.equal(get(size), 50);
});
