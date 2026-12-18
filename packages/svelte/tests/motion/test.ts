// @vitest-environment jsdom
import '../helpers.js'; // for the matchMedia polyfill
import { describe, it, assert } from 'vitest';
import { get } from 'svelte/store';
import { spring, tweened, Spring, Tween, type TweenOptions } from 'svelte/motion';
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
			const run_frame = use_manual_frames();

			const failing = new Tween(0, { duration: 100 });
			const size = new Tween(0, { duration: 100 });

			failing.set(100, {
				easing: () => {
					throw new Error('easing failed');
				}
			});
			size.set(100);

			assert.throws(() => run_frame(50), 'easing failed');
			assert.equal(size.current, 50);

			run_frame(75);
			assert.equal(size.current, 75);
		});

		it('stops the previous animation when a retargeted one throws', () => {
			const run_frame = use_manual_frames();
			const size = new Tween(0, { duration: 100 });

			size.set(100);
			run_frame(10);

			size.set(200, {
				interpolate: () => {
					throw new Error('interpolate failed');
				}
			});
			assert.throws(() => run_frame(20), 'interpolate failed');

			size.set(300, { duration: 0 });
			run_frame(30);
			assert.equal(size.current, 300);
		});

		it('stops an animation running behind a delayed one when a retargeted one throws', () => {
			const run_frame = use_manual_frames();
			const size = new Tween(0, { duration: 1000 });

			size.set(100);
			size.set(150, { delay: 500 });
			size.set(200, {
				interpolate: () => {
					throw new Error('interpolate failed');
				}
			});
			assert.throws(() => run_frame(10), 'interpolate failed');

			size.set(300, { duration: 0 });
			run_frame(20);
			run_frame(2000);
			assert.equal(size.current, 300);
		});

		it.each([null, undefined])('sets immediately from %s by default', (initial) => {
			raf.reset();
			const size = new Tween<number | null | undefined>(initial);

			size.set(10);
			assert.equal(size.current, 10);

			raf.tick(1);
			assert.equal(size.current, 10);
		});

		it('cancels all pending custom tweens when setting immediately from null', () => {
			raf.reset();
			const size = new Tween<number | null>(null);
			const options: TweenOptions<number | null> = {
				interpolate: (_, b) => () => b
			};

			size.set(10, options);
			size.set(20, options);
			size.set(30);
			assert.equal(size.current, 30);

			raf.tick(1);
			assert.equal(size.current, 30);
		});

		it.each(['constructor', 'set'])(
			'interpolates from null with a custom interpolator passed to %s',
			(method) => {
				raf.reset();
				const options: TweenOptions<number | null> = {
					duration: 100,
					interpolate: (a, b) => (t) => (a ?? 0) * (1 - t) + (b ?? 0) * t
				};
				const size = new Tween<number | null>(null, method === 'constructor' ? options : undefined);

				size.set(100, method === 'set' ? options : undefined);
				raf.tick(50);
				assert.equal(size.current, 50);
			}
		);
	});

	it('tweened stops the previous animation when a retargeted one throws', () => {
		const run_frame = use_manual_frames();
		const size = tweened(0, { duration: 100 });

		size.set(100);
		run_frame(10);

		size.set(200, {
			interpolate: () => {
				throw new Error('interpolate failed');
			}
		});
		assert.throws(() => run_frame(20), 'interpolate failed');

		size.set(300, { duration: 0 });
		run_frame(30);
		assert.equal(get(size), 300);
	});

	it('tweened stops an animation running behind a delayed one when a retargeted one throws', () => {
		const run_frame = use_manual_frames();
		const size = tweened(0, { duration: 1000 });

		size.set(100);
		size.set(150, { delay: 500 });
		size.set(200, {
			interpolate: () => {
				throw new Error('interpolate failed');
			}
		});
		assert.throws(() => run_frame(10), 'interpolate failed');

		size.set(300, { duration: 0 });
		run_frame(20);
		run_frame(2000);
		assert.equal(get(size), 300);
	});

	it.each(['Tween', 'tweened'])(
		'runs one frame loop after %s stops every animation and starts another',
		(kind) => {
			const run_frame = use_manual_frames();
			let calls = 0;
			const options = {
				easing: (t: number) => {
					calls += 1;
					return t;
				}
			};

			const size =
				kind === 'Tween' ? new Tween(0, { duration: 1000 }) : tweened(0, { duration: 1000 });
			size.set(100);
			size.set(0, { duration: 0 });
			size.set(200, options);

			run_frame(16);
			run_frame(32);
			assert.equal(calls, 2);
		}
	);

	it('runs one frame loop after a tween restarts from inside a frame', () => {
		const run_frame = use_manual_frames();
		let calls = 0;
		let restarted = false;
		const size = tweened(0, { duration: 1000 });

		size.subscribe((value) => {
			if (restarted || value <= 10) return;
			restarted = true;

			// stops the only running task, then starts a new one while the frame runs
			size.set(0, { duration: 0 });
			size.set(100, {
				easing: (t) => {
					calls += 1;
					return t;
				}
			});
		});

		size.set(100);
		run_frame(0);
		run_frame(200);

		const before = calls;
		run_frame(300);
		run_frame(400);
		assert.equal(calls - before, 2);
	});

	it('tweened stops an animation whose value became nullish when set immediately', () => {
		const run_frame = use_manual_frames();
		const size = tweened<number | null>(0);

		size.set(null, { duration: 1000, interpolate: (_, to) => () => to });
		run_frame(10);
		assert.equal(get(size), null);

		size.set(300);
		run_frame(20);
		assert.equal(get(size), 300);
	});

	it('updates correctly when initialized with a `null`-ish value', () => {
		const size = new Tween(undefined as unknown as number, { duration: 0 });

		size.set(10);
		assert.equal(size.current, 10);
	});
});

/**
 * Like `requestAnimationFrame`, runs a scheduled callback once, unless it schedules itself again.
 * The shared helper keeps its callbacks forever, so it can't show a loop that stops scheduling
 */
function use_manual_frames() {
	raf.reset();

	// like `requestAnimationFrame`, run each requested callback once, in the next frame
	let callbacks: Array<(time: number) => void> = [];
	svelte_raf.tick = (callback: (time: number) => void) => callbacks.push(callback);

	return (time: number) => {
		const frame = callbacks;
		callbacks = [];
		raf.time = time;

		// one callback throwing doesn't stop the others
		const errors: unknown[] = [];
		for (const callback of frame) {
			try {
				callback(time);
			} catch (error) {
				errors.push(error);
			}
		}
		if (errors.length > 0) throw errors[0];
	};
}
