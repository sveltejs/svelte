// @vitest-environment jsdom
import '../helpers.js'; // for the matchMedia polyfill
import { describe, it, assert } from 'vitest';
import { get } from 'svelte/store';
import { spring, tweened, Spring, Tween, type TweenOptions } from 'svelte/motion';
import { raf } from '../animation-helpers.js';

describe('motion', () => {
	describe('spring', () => {
		it('handles new array entries', async () => {
			raf.reset();
			const values = spring([1]);
			const done = values.set([2, 3]);

			raf.tick(16);
			assert.equal(get(values)[1], 3);

			for (let time = 32; time <= 10000; time += 16) {
				raf.tick(time);
				await Promise.resolve();
			}

			await done;
			assert.deepEqual(get(values), [2, 3]);
		});

		it('animates a new array entry after it has settled', async () => {
			raf.reset();
			const values = spring<number[]>([]);

			const inserted = values.set([1]);
			raf.tick(16);
			await inserted;

			const done = values.set([100]);
			raf.tick(32);
			assert.isAbove(get(values)[0], 1);
			assert.isBelow(get(values)[0], 100);

			for (let time = 48; time <= 10000; time += 16) {
				raf.tick(time);
				await Promise.resolve();
			}

			await done;
			assert.deepEqual(get(values), [100]);
		});

		it('animates nested array entries after inserting them', async () => {
			raf.reset();
			const values = spring([{ y: 1 }]);
			const target = [{ y: 1 }, { y: 1 }];

			const inserted = values.set(target);
			raf.tick(16);
			await inserted;

			const done = values.update((target) => {
				for (const point of target) point.y = 100;
				return [...target];
			});
			raf.tick(32);

			const [first, second] = get(values);
			assert.equal(first.y, second.y);
			assert.isAbove(first.y, 1);
			assert.isBelow(first.y, 100);

			for (let time = 48; time <= 10000; time += 16) {
				raf.tick(time);
				await Promise.resolve();
			}

			await done;
		});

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

		it('resets soft momentum after a hard set', () => {
			raf.reset();
			const baseline = spring(0);
			const size = spring(0);

			size.set(100, { soft: 1 });
			raf.tick(16);

			size.set(0, { hard: true });
			assert.equal(get(size), 0);

			size.set(100);
			baseline.set(100);
			raf.tick(32);

			assert.equal(get(size), get(baseline));
		});
	});

	describe('Spring', () => {
		it.each([
			{ from: [1], to: [2, 3], snapped: { 1: 3 } },
			{ from: [1, 2], to: [2], snapped: {} },
			{ from: { x: 1 }, to: { x: 2, y: 3 }, snapped: { y: 3 } }
		])('snaps missing values when springing from $from to $to', async ({ from, to, snapped }) => {
			raf.reset();
			const spring = new Spring<any>(from);
			const done = spring.set(to);

			raf.tick(16);
			for (const [key, value] of Object.entries(snapped)) {
				assert.equal(spring.current[key], value);
			}
			assert.deepEqual(Object.keys(spring.current), Object.keys(to));
			assert.notDeepEqual(spring.current, to);

			for (let time = 32; time <= 10000; time += 16) {
				raf.tick(time);
				await Promise.resolve();
			}

			await done;
			assert.deepEqual(spring.current, to);
		});

		it('animates a new array entry after it has settled', async () => {
			raf.reset();
			const spring = new Spring<number[]>([]);

			const inserted = spring.set([1]);
			raf.tick(16);
			await inserted;

			const done = spring.set([100]);
			raf.tick(32);
			assert.isAbove(spring.current[0], 1);
			assert.isBelow(spring.current[0], 100);

			for (let time = 48; time <= 10000; time += 16) {
				raf.tick(time);
				await Promise.resolve();
			}

			await done;
			assert.deepEqual(spring.current, [100]);
		});

		it('animates nested array entries after inserting them', async () => {
			raf.reset();
			const spring = new Spring([{ y: 1 }]);
			const target = [{ y: 1 }, { y: 1 }];

			const inserted = spring.set(target);
			raf.tick(16);
			await inserted;

			for (const point of target) point.y = 100;
			const done = spring.set([...target]);
			raf.tick(32);

			const [first, second] = spring.current;
			assert.equal(first.y, second.y);
			assert.isAbove(first.y, 1);
			assert.isBelow(first.y, 100);

			for (let time = 48; time <= 10000; time += 16) {
				raf.tick(time);
				await Promise.resolve();
			}

			await done;
		});

		it.each(['constructor', 'toString', '__proto__'])(
			'handles a new own %s property',
			async (key) => {
				raf.reset();
				const spring = new Spring<Record<string, number>>({});
				const unrelated = new Spring(0);
				const target = { [key]: 1 };

				const done = spring.set(target);
				const unrelated_done = unrelated.set(100);
				raf.tick(16);

				assert.isTrue(Object.hasOwn(spring.current, key));
				assert.equal(spring.current[key], 1);
				assert.isAbove(unrelated.current, 0);
				assert.isBelow(unrelated.current, 100);

				for (let time = 32; time <= 10000; time += 16) {
					raf.tick(time);
					await Promise.resolve();
				}

				await Promise.all([done, unrelated_done]);
				assert.deepEqual(spring.current, target);
				assert.isTrue(Object.hasOwn(spring.current, key));
				assert.equal(unrelated.current, 100);
			}
		);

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

		it('resets momentum after an instant set', () => {
			raf.reset();
			const baseline = new Spring(0);
			const size = new Spring(0);

			size.set(100, { preserveMomentum: 1000 });
			raf.tick(16);

			size.set(0, { instant: true });
			assert.equal(size.current, 0);

			size.set(100);
			baseline.set(100);
			raf.tick(32);

			assert.equal(size.current, baseline.current);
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

		it('respects the delay when duration is 0', async () => {
			raf.reset();
			const size = tweened(0, { duration: 0, delay: 100 });
			let completed = false;
			const done = size.set(100).then(() => {
				completed = true;
			});

			raf.tick(99);
			await Promise.resolve();
			assert.equal(get(size), 0);
			assert.isFalse(completed);

			raf.tick(100);
			await done;
			assert.equal(get(size), 100);
		});

		it.each([0, 50])(
			'cancels all older tweens when a snap takes effect after %ims',
			async (delay) => {
				raf.reset();
				const size = tweened(0, { duration: 0 });
				size.set(1, { delay: 100 });
				size.set(2, { delay: 200 });
				const done = size.set(3, { delay });

				raf.tick(delay);
				await done;
				raf.tick(200);
				assert.equal(get(size), 3);
			}
		);

		it('skips superseded snaps even when a frame misses both deadlines', async () => {
			raf.reset();
			const size = tweened(0, { duration: 0 });
			const values: number[] = [];
			size.subscribe((value) => values.push(value));

			size.set(1, { delay: 100 }).then(() => size.set(-1));
			const done = size.set(2, { delay: 50 });
			raf.tick(101);
			await done;
			assert.deepEqual(values, [0, 2]);
		});

		it.each([95, 105])(
			'only completes a %ims tween if it ends before a delayed snap',
			async (duration) => {
				raf.reset();
				const size = tweened(0);
				let completed = false;
				size.set(duration, { duration }).then(() => {
					completed = true;
				});
				raf.tick(16);
				const done = size.set(200, { duration: 0, delay: 84 });

				raf.tick(80);
				assert.equal(get(size), 80);
				raf.tick(112);
				await done;
				assert.equal(completed, duration < 100);
				assert.equal(get(size), 200);
			}
		);

		it('does not stop a running tween at the deadline of a superseded snap', () => {
			raf.reset();
			const size = tweened(0);
			const baseline = tweened(0);
			for (const tween of [size, baseline]) {
				tween.set(200, { duration: 200 });
				if (tween === size) tween.set(-1, { delay: 100, duration: 0 });
				tween.set(300, { delay: 90, duration: 100 });
			}

			raf.tick(112);
			assert.equal(get(size), get(baseline));
		});

		it('runs unrelated tweens once per frame after canceling a delayed snap', () => {
			raf.reset();
			const size = tweened(0, { duration: 0 });
			size.set(1, { delay: 100 });
			size.set(0);

			let calls = 0;
			tweened(0).set(100, {
				easing: (t) => {
					calls++;
					return t;
				}
			});
			raf.tick(16);
			raf.tick(32);
			assert.equal(calls, 2);
		});

		it('does not interpolate a delayed zero-duration tween', async () => {
			raf.reset();
			const size = tweened(0);
			size.set(400, { duration: 400 });
			const done = size.set(100, {
				duration: 0,
				delay: 100,
				interpolate: () => {
					throw new Error('zero-duration tweens should not interpolate');
				}
			});

			raf.tick(50);
			assert.equal(get(size), 50);
			raf.tick(100);
			await done;
			raf.tick(200);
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
		it.each([
			{ from: [40, 80], to: [40, 80, 60], halfway: [40, 80, 60] },
			{ from: { x: 0 }, to: { x: 10, y: 20 }, halfway: { x: 5, y: 20 } },
			{ from: [null], to: [10], halfway: [10] }
		])('snaps missing values when tweening from $from to $to', async ({ from, to, halfway }) => {
			raf.reset();
			const tween = new Tween(from, { duration: 100 });
			const done = tween.set(to);

			raf.tick(50);
			assert.deepEqual(tween.current, halfway);

			raf.tick(101);
			await done;
			assert.deepEqual(tween.current, to);
		});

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

	it('updates correctly when initialized with a `null`-ish value', () => {
		const size = new Tween(undefined as unknown as number, { duration: 0 });

		size.set(10);
		assert.equal(size.current, 10);
	});
});
