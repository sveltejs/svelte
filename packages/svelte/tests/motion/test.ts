// @vitest-environment jsdom
import '../helpers.js'; // for the matchMedia polyfill
import { describe, it, assert } from 'vitest';
import { get } from 'svelte/store';
import { spring, tweened, Spring, Tween } from 'svelte/motion';
import { raf as svelte_raf } from 'svelte/internal/client';
import { raf } from '../animation-helpers.js';

describe('motion', () => {
	describe('spring', () => {
		it('handles initially undefined values', () => {
			const size = spring();

			size.set(100);
			assert.equal(get(size), 100);
		});

		it.each([false, true])('reaches the target after a hard set with soft=%s', async (soft) => {
			raf.reset();
			const size = spring(0);

			size.set(100);
			raf.tick(16);
			assert.isAbove(get(size), 0);
			assert.isBelow(get(size), 100);

			await size.set(10, { hard: true });
			assert.equal(get(size), 10);

			const completed_value = size.set(20, { soft }).then(() => get(size));

			for (let time = 32; time <= 10000; time += 16) {
				raf.tick(time);
				await Promise.resolve();
			}

			assert.deepEqual(
				{ value: get(size), completed_value: await completed_value },
				{ value: 20, completed_value: 20 }
			);
		});
	});

	describe('Spring', () => {
		it('preserves momentum when set while moving', () => {
			raf.reset();
			const size = new Spring(0);

			size.set(100);
			raf.tick(16);
			raf.tick(32);
			raf.tick(48);
			const current = size.current;

			size.set(-100, { preserveMomentum: 1000 });
			raf.tick(64);
			assert.isAbove(size.current, current);
		});
	});

	describe('tweened', () => {
		it('handles initially undefined values', () => {
			const size = tweened();

			size.set(100);
			assert.equal(get(size), 100);
		});

		it('sets immediately when duration is 0', () => {
			const size = tweened(0);

			size.set(100, { duration: 0 });
			assert.equal(get(size), 100);
		});

		it('updates correctly when initialized with a `null`-ish value', () => {
			const size = tweened(undefined as unknown as number, { duration: 0 });

			size.set(10);
			assert.equal(get(size), 10);

			size.update((v) => v + 10);
			assert.equal(get(size), 20);
		});

		it('updates non-numeric values immediately', () => {
			raf.reset();
			const boolean = tweened(false);

			boolean.set(true, { duration: 100 });

			raf.tick(1);
			assert.equal(get(boolean), true);
		});
	});

	describe('Tween', () => {
		it('sets immediately when duration is 0', () => {
			const size = new Tween(0);

			size.set(100, { duration: 0 });
			assert.equal(size.current, 100);
		});

		it('updates non-numeric values immediately', () => {
			raf.reset();
			const boolean = new Tween(false);

			boolean.set(true, { duration: 100 });

			raf.tick(1);
			assert.equal(boolean.current, true);
		});

		it('keeps other tweens running after one throws', () => {
			raf.reset();

			// like `requestAnimationFrame`, a callback runs once, unless it schedules itself again
			let frame: ((time: number) => void) | null = null;
			svelte_raf.tick = (callback: (time: number) => void) => (frame = callback);
			const run_frame = (time: number) => {
				const callback = frame;
				assert.ok(callback, 'no frame was scheduled');
				frame = null;
				raf.time = time;
				callback(time);
			};

			// a growing array can't be interpolated, so this tween throws on its first frame
			const bars = new Tween<number[]>([], { duration: 100 });
			const size = new Tween(0, { duration: 100 });

			bars.set([10]);
			size.set(100);

			assert.throws(() => run_frame(50), 'Cannot interpolate values of different type');
			assert.equal(size.current, 50);

			run_frame(75);
			assert.equal(size.current, 75);
		});
	});

	it('updates correctly when initialized with a `null`-ish value', () => {
		const size = new Tween(undefined as unknown as number, { duration: 0 });

		size.set(10);
		assert.equal(size.current, 10);
	});
});
