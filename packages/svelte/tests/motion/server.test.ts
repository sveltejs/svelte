// @vitest-environment jsdom
import { afterEach, assert, it } from 'vitest';
import { compile_directory } from '../helpers.js';
import { tweened } from 'svelte/motion';
import { render } from 'svelte/server';
import { get } from 'svelte/store';
import { raf } from '../../src/internal/client/timing.js';

const directory = `${__dirname}/samples/ssr`;
await compile_directory(directory, 'server');
const Component = (await import(`${directory}/_output/server/main.svelte.js`)).default;

afterEach(() => {
	raf.tasks.clear();
});

it.each(['constructors', 'of', 'set'])(
	'does not retain %s motion tasks during SSR',
	async (mode) => {
		assert.equal(raf.tasks.size, 0);

		for (let value = 1; value <= 3; value += 1) {
			const promises: Promise<void>[] = [];
			const rendered = render(Component, { props: { mode, value, promises } });
			const current = mode === 'set' ? 0 : value;

			assert.equal(
				rendered.body,
				`<!--[--><p>${current} ${value} ${current} ${value} 0 0</p><!--]-->`
			);
			assert.lengthOf(promises, mode === 'set' ? 4 : 0);

			let settled = 0;
			for (const promise of promises) {
				promise.then(
					() => settled++,
					() => settled++
				);
			}
			await Promise.resolve();
			assert.equal(settled, 0);
			assert.equal(raf.tasks.size, 0);
		}
	}
);

it('zero-duration tweens set immediately during SSR even with a delay', async () => {
	const size = tweened(0);
	size.set(100);
	assert.equal(get(size), 0);

	const done = size.update((target) => target, { duration: 0, delay: 100 });

	assert.equal(get(size), 100);
	assert.equal(raf.tasks.size, 0);
	await done;
});

it.each([undefined, null])('initializes immediately from %s during SSR', async (initial) => {
	const size = tweened<number | null | undefined>(initial);
	const done = size.set(100);

	assert.equal(get(size), 100);
	assert.equal(raf.tasks.size, 0);
	await done;
});
