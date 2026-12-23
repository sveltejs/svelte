// @vitest-environment node
import { assert, test } from 'vitest';
import { raf } from 'svelte/internal/client';
import { tweened } from 'svelte/motion';
import { get } from 'svelte/store';

test('zero-duration tweens set immediately during SSR even with a delay', async () => {
	const size = tweened(0);
	const done = size.set(100, { duration: 0, delay: 100 });

	assert.equal(get(size), 100);
	assert.equal(raf.tasks.size, 0);
	await done;
});

test.each([undefined, null])('initializes immediately from %s during SSR', async (initial) => {
	const size = tweened<number | null | undefined>(initial);
	const done = size.set(100);

	assert.equal(get(size), 100);
	assert.equal(raf.tasks.size, 0);
	await done;
});

test('animated tweens do nothing during SSR', async () => {
	const size = tweened(0);
	const done = size.set(100);

	assert.equal(raf.tasks.size, 0);
	await done;
	assert.equal(get(size), 0);

	await size.update((target) => target + 1, { duration: 0 });
	assert.equal(get(size), 1);
});
