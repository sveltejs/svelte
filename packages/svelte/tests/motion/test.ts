// @vitest-environment jsdom
import '../helpers.js'; // for the matchMedia polyfill
import { describe, it, assert } from 'vitest';
import { effect_root, proxy, render_effect } from 'svelte/internal/client';
import { get } from 'svelte/store';
import { spring, tweened, Spring, Tween, type TweenOptions } from 'svelte/motion';
import { raf } from '../animation-helpers.js';
import { fork } from 'svelte';
import { disable_async_mode_flag, enable_async_mode_flag } from '../../src/internal/flags';

describe('motion', () => {
	for (const legacy of [false, true]) {
		const api = legacy ? 'spring' : 'Spring';

		function create() {
			raf.reset();
			const s = legacy ? spring(0) : new Spring(0);
			return {
				raw: s,
				read: () => (legacy ? get(s) : s.current),
				set: (value: number, ms = 0) =>
					s.set(value, legacy ? { soft: ms / 1000 } : { preserveMomentum: ms })
			};
		}

		it(`${api} snaps new entries when started by a subscriber in the same frame`, () => {
			raf.reset();
			const progress = spring(0);
			const items = legacy ? spring([10]) : new Spring([10]);
			const unsubscribe = progress.subscribe((n) => {
				if (n > 0) items.set([110, 20]);
			});

			progress.set(100);
			raf.tick(1000 / 60);
			unsubscribe();
			assert.deepEqual(legacy ? get(items) : items.current, [10, 20]);

			items.set([110, 120]);
			raf.tick(1000 / 30);
			assert.deepEqual(legacy ? get(items) : items.current, [25, 35]);
		});

		it(`${api} starts a reinserted entry at rest when the clock has not advanced`, () => {
			raf.reset();
			const items = legacy ? spring([0, 0]) : new Spring([0, 0]);
			const read = () => (legacy ? get(items) : items.current);
			items.set([100, 100]);
			raf.tick(1000 / 60);
			items.set([100]);
			raf.tick(1000 / 60);
			assert.deepEqual(read(), [15]);
			items.set([100, 1000]);
			raf.tick(1000 / 60);
			assert.deepEqual(read(), [15, 1000]);
			raf.tick(1000 / 30);
			assert.deepEqual(read(), [30.75, 1000]);
		});

		it(`${api} follows the 60 Hz trajectory across frame rates`, () => {
			const schedules = [[1, 2], [0.5, 1, 1.5, 2], [2], [0.5, 2]];
			for (const frames of schedules) {
				const motion = create();
				motion.set(100);
				for (const frame of frames) raf.tick((frame * 1000) / 60);
				// The first two steps of the existing 60 Hz response are 15 and 30.75.
				assert.closeTo(motion.read(), 30.75, 1e-10);
			}
		});

		it(`${api} applies a target change only to the remainder of a step`, () => {
			const motion = create();
			motion.set(100);
			raf.tick(1000 / 120);
			const midpoint = motion.read();
			motion.set(0);
			raf.tick(1000 / 120);
			assert.closeTo(motion.read(), midpoint, 1e-10);
			raf.tick(1000 / 60);
			assert.closeTo(motion.read(), midpoint, 1e-10);
		});

		it(`${api} keeps the previous force when a target reuses a nested point`, () => {
			for (const render of [false, true]) {
				raf.reset();
				const s = legacy ? spring([{ y: 0 }]) : new Spring([{ y: 0 }]);
				const point = { y: 100 };
				s.set([point]);
				if (render) raf.tick(1000 / 60);

				raf.time = 25;
				point.y = 200;
				s.set([point]);
				raf.tick(1000 / 30);

				// The first step targets 100. The second is split equally between 100 and 200.
				assert.closeTo((legacy ? get(s) : s.current)[0].y, 38.25, 1e-10);
			}
		});

		it(`${api} only reads a target getter until its last frame or replacement`, () => {
			for (const render of [false, true]) {
				raf.reset();
				const s = legacy ? spring({ x: 0 }) : new Spring({ x: 0 });
				let available = true;
				s.set({
					get x() {
						assert.ok(available);
						return 100;
					}
				});
				if (render) {
					raf.tick(1000 / 60);
					available = false;
				}

				raf.time = 25;
				s.set({ x: 200 });
				raf.tick(1000 / 30);
				assert.closeTo((legacy ? get(s) : s.current).x, 38.25, 1e-10);
			}
		});

		it.each([0, 100])(
			`${api} retargets an inserted entry mid-step when the first entry targets %s`,
			(x) => {
				const positions = [];
				for (const render of [false, true]) {
					raf.reset();
					const s = legacy ? spring([0]) : new Spring([0]);
					const read = () => (legacy ? get(s) : s.current);
					s.set([x, 10]);
					if (render) {
						raf.tick(1000 / 120);
						assert.equal(read()[1], 10);
					} else {
						raf.time = 1000 / 120;
					}

					s.set([x, 110]);
					raf.tick(1000 / 80);
					assert.closeTo(read()[1], 13.75, 1e-10);
					raf.tick(1000 / 60);
					assert.closeTo(read()[1], 17.5, 1e-10);
					raf.tick(25);
					positions.push(read()[1]);
				}
				assert.closeTo(positions[0], positions[1], 1e-10);
			}
		);

		it(`${api} does not reuse the velocity of a removed entry after reinserting it`, () => {
			raf.reset();
			const s = legacy ? spring([0, 0]) : new Spring([0, 0]);
			const read = () => (legacy ? get(s) : s.current);
			s.set([100]);
			raf.tick(1000 / 60);
			s.set([100, 1000]);
			raf.tick(25);
			assert.equal(read()[1], 1000);

			// Only the first entry changes while the second step is still in progress.
			s.set([200, 1000]);
			raf.tick(1000 / 30);
			assert.deepEqual(read(), [38.25, 1000]);
		});

		it(`${api} preserves position and velocity on a fractional momentum reset`, () => {
			const reference = create();
			reference.set(100, 200);
			raf.tick(1000 / 60);
			const first = reference.read();
			raf.tick(1000 / 30);
			const second = reference.read();

			for (const [render, target] of [
				[true, 100],
				[true, -1000],
				[false, -1000]
			] as const) {
				const motion = create();
				motion.set(100, 200);
				if (render) raf.tick(25);
				else raf.time = 25;

				motion.set(target, 200);
				raf.tick(25);
				const midpoint = (first + second) / 2;
				assert.closeTo(motion.read(), midpoint, 1e-10);
				raf.tick(25.000001);
				assert.isAbove(motion.read(), midpoint);
				raf.tick(1000 / 30);
				// At the midpoint the velocity is halfway between the two step velocities.
				const velocity = (first + (second - first)) / 2;
				assert.closeTo(motion.read(), midpoint + velocity / 2, 1e-10);
			}
		});

		it(`${api} resolves stationary requests before the recovery step finishes`, async () => {
			raf.reset();
			const values = legacy ? spring([3]) : new Spring([3]);
			const read = () => (legacy ? get(values) : values.current);

			for (const start of [0, 1000]) {
				raf.time = start;
				const target = start ? [3, 7] : [3];
				const release = legacy ? { soft: 0.1 } : { preserveMomentum: 100 };
				let done = false;
				values.set(target, start ? {} : release).then(() => {
					done = true;
				});

				raf.tick(start + 1000 / 120);
				await Promise.resolve();
				await Promise.resolve();
				assert.isTrue(done);
				const shown = read();
				assert.deepEqual(shown, target);

				raf.tick(start + 1000 / 60);
				assert.strictEqual(read(), shown);
			}
		});

		it(`${api} recovers one step of momentum at rest regardless of intermediate frames`, () => {
			for (const render of [false, true]) {
				const motion = create();
				motion.set(0, 100);
				if (render) raf.tick(1000 / 120);
				raf.tick(1000 / 60);

				motion.set(100);
				raf.tick(1000 / 30);
				// Two of the six recovery steps contribute to the first move.
				assert.closeTo(motion.read(), 5, 1e-10);
			}
		});

		it(`${api} starts a second release from rest with the latest stiffness`, () => {
			const motion = create();
			motion.set(0, 100);
			raf.time = 1000 / 120;
			motion.raw.stiffness = 0.3;
			motion.set(100, 100);
			raf.tick(1000 / 60);

			// Half a step at the new stiffness with one sixth of the mass recovered.
			assert.closeTo(motion.read(), 2.5, 1e-10);
		});

		it(`${api} clears a partial recovery on an instant update`, () => {
			for (const time of [0, 25]) {
				for (const render of [false, true]) {
					for (const repeat of [false, true]) {
						const motion = create();
						motion.set(100, 500);
						if (render && time) raf.tick(1000 / 60);
						raf.time = time;
						if (repeat) motion.set(100);
						motion.raw.set(20, legacy ? { hard: true } : { instant: true });
						motion.set(120);
						assert.equal(motion.read(), 20);
						raf.tick(time + 1000 / 60);
						// The first step has full strength, even between frames.
						assert.closeTo(motion.read(), 35, 1e-10);
					}
				}
			}
		});

		it(`${api} starts at the new input time after an instant update`, () => {
			for (const render of [false, true]) {
				const motion = create();
				motion.set(100);
				raf.time = 5;
				motion.raw.set(20, legacy ? { hard: true } : { instant: true });
				if (render) raf.tick(1000 / 60);
				raf.time = 20;
				motion.set(120);
				raf.tick(20 + 1000 / 60);
				assert.closeTo(motion.read(), 35, 1e-10);
			}
		});

		it(`${api} does not reverse on release after a change of direction`, () => {
			const motion = create();
			motion.set(100);
			raf.tick(1000 / 60);
			motion.set(-100);
			raf.tick(1750 / 60);
			const current = motion.read();
			assert.isBelow(current, 15);
			motion.set(-100, 500);
			raf.tick(1750 / 60);
			assert.closeTo(motion.read(), current, 1e-10);
			raf.tick(2000 / 60);
			assert.isBelow(motion.read(), current);
			raf.tick(3000 / 60);
			assert.isBelow(motion.read(), current);
		});

		it(`${api} does not overshoot between two fast steps`, () => {
			const motion = create();
			motion.raw.stiffness = 0.95;
			motion.raw.damping = 0.9;
			motion.set(100);
			raf.tick(1000 / 60);
			const first = motion.read();
			raf.tick(25);
			const middle = motion.read();
			raf.tick(1000 / 30);
			assert.isAbove(middle, first);
			assert.isBelow(middle, motion.read());
		});

		it(`${api} ignores a target replaced at the same instant as a release`, () => {
			for (const release_first of [true, false]) {
				const motion = create();
				motion.set(100);
				raf.tick(1000 / 60);
				raf.time = 17;
				motion.set(-500, release_first ? 500 : 0);
				motion.set(100, release_first ? 0 : 500);
				raf.tick(1000 / 30);
				assert.isAbove(motion.read(), 15);
				assert.isBelow(motion.read(), 31);
			}
		});

		it(`${api} does not fling a whole step after a short pulse`, () => {
			const motion = create();
			motion.set(100);
			raf.tick(1);
			const current = motion.read();
			assert.closeTo(current, 0.9, 1e-10);
			motion.set(0, 500);
			raf.tick(1000 / 60);
			assert.isAbove(motion.read(), current);
			assert.isBelow(motion.read(), 2 * current);
		});

		it(`${api} applies parameter changes after the step already in progress`, () => {
			for (const render of [false, true]) {
				const motion = create();
				motion.set(100);
				if (render) raf.tick(1000 / 240);
				raf.time = 1000 / 120;
				motion.raw.stiffness = 0.9;
				motion.set(0);
				raf.tick(1000 / 60);
				assert.closeTo(motion.read(), 7.5, 1e-10);
			}
		});

		it(`${api} uses parameters changed before the first step`, () => {
			const motion = create();
			motion.set(100);
			motion.raw.stiffness = 0.9;
			raf.tick(1000 / 60);
			assert.closeTo(motion.read(), 90, 1e-10);
		});

		it(`${api} applies live parameters at the next step without a new target`, () => {
			for (const [key, value, expected] of [
				['stiffness', 0.9, 96.225],
				['damping', 1, 41.1375],
				['precision', 200, 100]
			] as const) {
				for (const render of [false, true]) {
					const motion = create();
					motion.set(100);
					if (render) raf.tick(1000 / 60);
					raf.time = 25;
					motion.raw[key] = value;
					assert.equal(motion.raw[key], value);
					raf.tick(1000 / 30);
					assert.closeTo(motion.read(), 30.75, 1e-10);
					raf.tick(50);
					assert.closeTo(motion.read(), expected, 1e-10);
				}
			}
		});

		it(`${api} does not read a cancelled target when changing parameters`, () => {
			raf.reset();
			const s = legacy ? spring({ x: 0 }) : new Spring({ x: 0 });
			s.set({
				get x(): number {
					throw new Error('Unexpected target read');
				}
			});
			raf.time = 25;
			s.stiffness = 0.9;
			s.set({ x: 20 }, legacy ? { hard: true } : { instant: true });
			s.set({ x: 120 });
			raf.tick(25 + 1000 / 60);
			assert.closeTo((legacy ? get(s) : s.current).x, 110, 1e-10);
		});

		it(`${api} does not round intermediate frames into a date after retargeting`, () => {
			for (const extra of [false, true]) {
				raf.reset();
				const opts = { stiffness: 0.5, damping: 1 };
				const s = legacy ? spring(new Date(0), opts) : new Spring(new Date(0), opts);
				s.set(new Date(100));
				raf.tick(1000 / 60);
				if (extra) raf.tick(18);
				raf.time = 25;
				s.set(new Date(0));
				raf.tick(1000 / 30);
				// Equal and opposite half-step forces leave the timestamp unchanged.
				assert.equal((legacy ? get(s) : s.current).getTime(), 50);
			}
		});

		it(`${api} settles an underdamped date instead of oscillating around its target`, async () => {
			raf.reset();
			const opts = { stiffness: 0.25, damping: 0.45 };
			const s = legacy ? spring(new Date(0), opts) : new Spring(new Date(0), opts);
			const done = s.set(new Date(100));

			for (let i = 1; i <= 90; i++) raf.tick((i * 1000) / 30);
			assert.equal((legacy ? get(s) : s.current).getTime(), 100);
			await done;
		});

		it(`${api} keeps sub-millisecond movement until dates settle`, () => {
			raf.reset();
			const opts = { stiffness: 0.5, damping: 1 };
			const date = (t: number) => ({ x: [new Date(t)] });
			const s = legacy ? spring(date(0), opts) : new Spring(date(0), opts);
			const read = () => (legacy ? get(s) : s.current).x[0];

			s.set(date(10));
			raf.tick(1000 / 120);
			s.set(date(11));
			s.set(date(10));
			raf.tick(1000 / 60);
			assert.equal(read().getTime(), 5);
			for (let i = 2; i <= 24; i++) raf.tick((i * 1000) / 60);
			assert.equal(read().getTime(), 10);
		});

		it(`${api} does not subscribe the caller to a replaced target`, () => {
			raf.reset();
			const old = proxy({ x: 100 });
			const s = legacy ? spring({ x: 0 }) : new Spring({ x: 0 });
			s.set(old);
			raf.tick(1000 / 120);

			let calls = 0;
			const destroy = effect_root(() => {
				render_effect(() => {
					calls++;
					s.set({ x: 10 });
				});
			});
			old.x = 200;
			raf.tick(1000 / 60);
			destroy();
			assert.equal(calls, 1);
		});

		it(`${api} caps long pauses even with multiple updates before a frame`, () => {
			const motion = create();
			motion.set(100);
			raf.time = 100;
			motion.set(100);
			raf.time = 200;
			motion.set(100);
			raf.tick(300);
			assert.closeTo(motion.read(), 30.75, 1e-10);
		});
	}

	describe('spring', () => {
		it('keeps parameter updates local to a $state wrapper', () => {
			raf.reset();
			const raw = spring(0);
			const wrapped = proxy(raw);
			const seen: number[] = [];
			const destroy = effect_root(() => {
				render_effect(() => {
					seen.push(wrapped.stiffness);
				});
			});
			wrapped.stiffness = 0.9;
			wrapped.set(100);
			raf.tick(1000 / 60);
			destroy();
			assert.deepEqual(seen, [0.15, 0.9]);
			assert.equal(raw.stiffness, 0.15);
			assert.closeTo(get(raw), 15, 1e-10);
		});

		it('skips the old target when stiffness and damping make a set immediate', () => {
			raf.reset();
			const s = spring({ x: 0 });
			s.set({
				get x(): number {
					throw new Error('Unexpected target read');
				}
			});
			raf.time = 25;
			s.stiffness = 1;
			s.damping = 1;
			s.set({ x: 20 });
			assert.equal(get(s).x, 20);
		});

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
		it('uses the committed spring options after a fork', async () => {
			raf.reset();
			enable_async_mode_flag();
			try {
				const s = new Spring(0, { stiffness: 0 });
				await fork(() => {
					s.stiffness = 0.8;
					s.damping = 1;
					s.precision = 25;
				}).commit();

				s.set(100);
				raf.tick(1000 / 60);
				assert.equal(s.current, 80);
				raf.tick(1000 / 30);
				assert.equal(s.current, 100);
			} finally {
				disable_async_mode_flag();
			}
		});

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
