// @vitest-environment jsdom
import '../helpers.js'; // for the matchMedia polyfill
import { describe, it, assert } from 'vitest';
import { get } from 'svelte/store';
import { spring, tweened, Spring, Tween, type TweenOptions } from 'svelte/motion';
import { raf as svelte_raf } from 'svelte/internal/client';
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

	it.each(['Spring', 'spring'])('%s animates again after a frame throws', async (kind) => {
		const run_frame = use_manual_frames();
		const instance = kind === 'Spring' ? new Spring({ pos: { x: 0 } }) : null;
		const store = kind === 'spring' ? spring({ pos: { x: 0 } }) : null;
		const size = (instance ?? store)!;
		const current = () => (instance ? instance.current : get(store!));

		// a target of the wrong shape throws in the first frame
		size.set({} as { pos: { x: number } });
		assert.throws(() => run_frame(16));

		let resolved = false;
		size.set({ pos: { x: 10 } }).then(() => (resolved = true));
		for (let time = 32; time < 5000; time += 16) run_frame(time);
		await new Promise((fulfil) => setTimeout(fulfil, 0));

		assert.equal(current().pos.x, 10);
		assert.ok(resolved);
	});

	it.each(['Tween', 'tweened'])(
		'%s stops every earlier animation when a retargeted one throws',
		(kind) => {
			const run_frame = use_manual_frames();
			const tween = kind === 'Tween' ? new Tween(0, { duration: 1000 }) : null;
			const store = kind === 'tweened' ? tweened(0, { duration: 1000 }) : null;
			const size = (tween ?? store)!;
			const current = () => (tween ? tween.current : get(store!));

			// one animation running, one waiting behind a delay, then one that throws
			size.set(100);
			run_frame(100);
			size.set(150, { delay: 500 });
			size.set(200, {
				interpolate: () => {
					throw new Error('interpolate failed');
				}
			});
			assert.throws(() => run_frame(200), 'interpolate failed');

			const value = current();
			run_frame(700);
			run_frame(2000);
			assert.equal(current(), value);

			// and a later animation still runs
			size.set(500);
			run_frame(2100);
			assert.notEqual(current(), value);
		}
	);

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
