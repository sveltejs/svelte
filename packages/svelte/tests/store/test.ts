import { describe, it, assert } from 'vitest';
import {
	readable,
	writable,
	derived,
	get,
	readonly,
	toStore,
	type Readable,
	fromStore
} from 'svelte/store';
import { source, set } from '../../src/internal/client/reactivity/sources';
import * as $ from '../../src/internal/client/runtime';
import { flushSync } from '../../src/internal/client/reactivity/batch';
import { effect_root, render_effect } from 'svelte/internal/client';

describe('writable', () => {
	it('creates a writable store', () => {
		const count = writable(0);

		const values: number[] = [];

		const unsubscribe = count.subscribe((value) => {
			values.push(value);
		});

		count.set(1);
		count.update((n) => n + 1);

		unsubscribe();

		count.set(3);
		count.update((n) => n + 1);

		assert.deepEqual(values, [0, 1, 2]);
	});

	it('creates an undefined writable store', () => {
		const store = writable();

		const values: unknown[] = [];

		const unsubscribe = store.subscribe((value) => {
			values.push(value);
		});

		unsubscribe();

		assert.deepEqual(values, [undefined]);
	});

	it('calls provided subscribe handler', () => {
		let called = 0;

		const store = writable(0, () => {
			called += 1;
			return () => (called -= 1);
		});

		const unsubscribe1 = store.subscribe(() => {});
		assert.equal(called, 1);

		const unsubscribe2 = store.subscribe(() => {});
		assert.equal(called, 1);

		unsubscribe1();
		assert.equal(called, 1);

		unsubscribe2();
		assert.equal(called, 0);
	});

	it('keeps a subscription started during cleanup', () => {
		const values: number[] = [];
		let cleanups = 0;
		let unsubscribe: () => void;

		const store = writable(0, () => {
			return () => {
				cleanups += 1;
				if (cleanups === 1) {
					unsubscribe = store.subscribe((value) => values.push(value));
				}
			};
		});

		unsubscribe = store.subscribe(() => {});
		unsubscribe();
		store.set(1);
		unsubscribe();

		assert.deepEqual(values, [0, 1]);
		assert.equal(cleanups, 2);
	});

	it('does not assume immutable data', () => {
		const obj = {};
		let called = 0;

		const store = writable(obj);

		store.subscribe(() => {
			called += 1;
		});

		store.set(obj);
		assert.equal(called, 2);

		store.update((obj) => obj);
		assert.equal(called, 3);
	});

	it('only calls subscriber once initially, including on resubscriptions', () => {
		let num = 0;
		const store = writable(num, (set) => set((num += 1)));

		let count1 = 0;
		let count2 = 0;

		store.subscribe(() => (count1 += 1))();
		assert.equal(count1, 1);

		const unsubscribe = store.subscribe(() => (count2 += 1));
		assert.equal(count2, 1);

		unsubscribe();
	});

	it('rolls back a subscription whose initial run throws', () => {
		let starts = 0;
		let stops = 0;
		let calls = 0;

		const store = writable(0, () => {
			starts += 1;
			return () => {
				stops += 1;
			};
		});

		assert.throws(
			() =>
				store.subscribe(() => {
					calls += 1;
					throw new Error('boom');
				}),
			'boom'
		);
		assert.equal(starts, 1);
		assert.equal(stops, 1);

		// the leaked subscriber must not be called again
		store.set(1);
		assert.equal(calls, 1);

		const values: number[] = [];
		const unsubscribe = store.subscribe((value) => values.push(value));
		assert.equal(starts, 2);
		assert.deepEqual(values, [1]);

		unsubscribe();
		assert.equal(stops, 2);
	});

	it('keeps other subscribers when an initial run throws', () => {
		let stops = 0;
		const values: number[] = [];

		const store = writable(0, () => {
			return () => {
				stops += 1;
			};
		});

		const unsubscribe = store.subscribe((value) => values.push(value));

		assert.throws(
			() =>
				store.subscribe(() => {
					throw new Error('boom');
				}),
			'boom'
		);
		assert.equal(stops, 0);

		store.set(1);
		assert.deepEqual(values, [0, 1]);

		unsubscribe();
		assert.equal(stops, 1);
	});

	it('preserves the initial error if cleanup also throws', () => {
		let starts = 0;

		const store = writable(0, () => {
			starts += 1;
			return () => {
				throw new Error('cleanup failed');
			};
		});

		assert.throws(
			() =>
				store.subscribe(() => {
					throw new Error('boom');
				}),
			'boom'
		);

		// the store can be started again afterwards
		const values: number[] = [];
		store.subscribe((value) => values.push(value));
		assert.equal(starts, 2);
		assert.deepEqual(values, [0]);
	});

	it('rolls back a subscription whose start throws', () => {
		let starts = 0;
		let stops = 0;
		let calls = 0;

		const store = writable(0, () => {
			starts += 1;

			if (starts === 1) {
				throw new Error('boom');
			}

			return () => {
				stops += 1;
			};
		});

		assert.throws(
			() =>
				store.subscribe(() => {
					calls += 1;
				}),
			'boom'
		);
		assert.equal(starts, 1);
		assert.equal(calls, 0);

		const values: number[] = [];
		const unsubscribe = store.subscribe((value) => values.push(value));

		assert.equal(starts, 2);
		assert.deepEqual(values, [0]);

		store.set(1);

		assert.equal(calls, 0);
		assert.deepEqual(values, [0, 1]);

		unsubscribe();

		assert.equal(stops, 1);
	});

	it('rolls back the triggering subscription when a subscriber registered during start throws', () => {
		let stops = 0;

		const store = writable(1, () => {
			store.subscribe(() => {
				throw new Error('nested');
			});

			return () => {
				stops += 1;
			};
		});

		const seen: number[] = [];

		assert.throws(() => store.subscribe((value) => seen.push(value)), /nested/);
		// the nested subscription runs synchronously during start, so its
		// error reaches the start notifier before the triggering subscriber
		// is delivered, and no stop function is ever returned
		assert.deepEqual(seen, []);
		assert.equal(stops, 0);

		store.set(2);

		// the triggering caller never received an unsubscribe function, so
		// its subscription must not stay registered
		assert.deepEqual(seen, []);
	});

	it('delivers the initial value before an update from the triggering subscriber', () => {
		const nested: number[] = [];
		const triggering: number[] = [];

		const store = writable(1, () => {
			store.subscribe((value) => nested.push(value));
			return () => {};
		});

		store.subscribe((value) => {
			triggering.push(value);

			if (value === 1) {
				store.set(2);
			}
		});

		assert.deepEqual(triggering, [1, 2]);
		assert.deepEqual(nested, [1, 2]);
	});

	it('delivers a NaN update to a subscriber registered during start', () => {
		const nested: number[] = [];
		const triggering: number[] = [];

		const store = writable(1, () => {
			store.subscribe((value) => nested.push(value));
			return () => {};
		});

		store.subscribe((value) => {
			triggering.push(value);

			if (value === 1) {
				store.set(NaN);
			}
		});

		assert.deepEqual(triggering, [1, NaN]);
		assert.deepEqual(nested, [1, NaN]);
	});

	it('delivers a same-reference object update during initial delivery once', () => {
		const object = { count: 1 };
		const nested: number[] = [];
		const triggering: number[] = [];

		const store = writable(object, () => {
			store.subscribe((value) => {
				nested.push(value.count);

				if (nested.length === 1) {
					object.count = 3;
					store.set(object);
				}
			});
			return () => {};
		});

		store.subscribe((value) => {
			triggering.push(value.count);

			if (triggering.length === 1) {
				object.count = 2;
				store.set(object);
			}
		});

		// nested subscribes synchronously during start (count 1, then sets
		// count 3 before the triggering subscriber is delivered), and the
		// triggering subscriber's count 2 update reaches both once
		assert.deepEqual(triggering, [3, 2]);
		assert.deepEqual(nested, [1, 2]);
	});

	it('delivers the current value synchronously to a subscription made during start', () => {
		const prefs = writable({ theme: 'dark' } as Record<string, string>, (set) => {
			set({ ...get(prefs), font: 'sans' });
		});

		assert.deepEqual(get(prefs), { theme: 'dark', font: 'sans' });
	});

	it('does not skip intermediate updates for a subscriber registered during start', () => {
		const log: string[] = [];
		const status = writable('idle', () => {
			status.subscribe((value) => log.push(value));
		});

		status.subscribe((value) => {
			if (value === 'idle') {
				status.set('loading');
				status.set('ready');
			}
		});

		assert.deepEqual(log, ['idle', 'loading', 'ready']);
	});

	it('does not invoke a rolled-back subscriber for an already-queued update', () => {
		const open = writable(false);
		const raw = writable('invalid');
		const seen: string[] = [];
		const other: string[] = [];

		raw.subscribe((text) => other.push(text));

		open.subscribe((active) => {
			if (!active) return;

			try {
				raw.subscribe((text) => {
					seen.push(text);

					try {
						JSON.parse(text);
					} catch (error) {
						raw.set('{}');
						throw error;
					}
				});
			} catch {}
		});

		open.set(true);

		assert.deepEqual(seen, ['invalid']);
		// other subscribers still receive the queued update
		assert.deepEqual(other, ['invalid', '{}']);
	});

	it('does not strand the subscriber queue when a cleanup retry throws', () => {
		const reconnect = writable(false);
		const raw = writable('', () => () => reconnect.set(true));

		reconnect.subscribe((retry) => {
			if (retry) raw.subscribe((text) => JSON.parse(text));
		});

		assert.throws(() => raw.subscribe((text) => JSON.parse(text)));

		const other = writable(0);
		const seen: number[] = [];

		other.subscribe((n) => seen.push(n));
		other.set(1);
		other.set(2);

		assert.deepEqual(seen, [0, 1, 2]);
	});

	it('no error even if unsubscribe calls twice', () => {
		let num = 0;
		const store = writable(num, (set) => set((num += 1)));
		const unsubscribe = store.subscribe(() => {});
		unsubscribe();
		assert.doesNotThrow(() => unsubscribe());
	});

	it('continues notifying stores after a subscriber throws', () => {
		const broken = writable(0);
		const healthy = writable(0);
		const values: number[] = [];
		const error = new Error('subscriber failed');

		broken.subscribe((value) => {
			if (value === 1) throw error;
		});
		healthy.subscribe((value) => values.push(value));

		assert.throws(() => broken.set(1), error);
		healthy.set(1);
		assert.deepEqual(values, [0, 1]);
	});

	it('rethrows the first error after notifying the remaining subscribers', () => {
		const a = writable(0);
		const b = writable(0);
		const log: string[] = [];
		const errors: unknown[] = [];

		a.subscribe((value) => {
			log.push(`first ${value}`);
			if (value === 1) {
				b.set(1);
				throw undefined;
			}
		});
		a.subscribe((value) => {
			log.push(`second ${value}`);
			if (value === 1) throw new Error('second error');
		});
		b.subscribe((value) => log.push(`b ${value}`));
		log.length = 0;

		try {
			a.set(1);
		} catch (error) {
			errors.push(error);
		}

		assert.deepEqual(errors, [undefined]);
		assert.deepEqual(log, ['first 1', 'second 1', 'b 1']);
	});
});

describe('readable', () => {
	it('creates a readable store', () => {
		let running;
		let tick = (value: any) => {};

		const store = readable(undefined, (set) => {
			tick = set;
			running = true;

			// @ts-ignore
			set(0);

			return () => {
				tick = () => {};
				running = false;
			};
		});

		assert.ok(!running);

		const values: number[] = [];

		const unsubscribe = store.subscribe((value) => {
			// @ts-ignore
			values.push(value);
		});

		assert.ok(running);
		tick(1);
		tick(2);

		unsubscribe();

		assert.ok(!running);
		tick(3);
		tick(4);

		assert.deepEqual(values, [0, 1, 2]);
	});

	it('passes an optional update function', () => {
		let running;

		let tick = (value: any) => {};
		let add = (value: any) => {};

		const store = readable(undefined, (set, update) => {
			tick = set;
			running = true;
			add = (n) => update((value) => value + n);

			// @ts-ignore
			set(0);

			return () => {
				tick = () => {};
				add = (_) => {};
				running = false;
			};
		});

		assert.ok(!running);

		const values: number[] = [];

		const unsubscribe = store.subscribe((value) => {
			// @ts-ignore
			values.push(value);
		});

		assert.ok(running);
		tick(1);
		tick(2);
		add(3);
		add(4);
		tick(5);
		add(6);

		unsubscribe();

		assert.ok(!running);
		tick(7);
		add(8);

		assert.deepEqual(values, [0, 1, 2, 5, 9, 5, 11]);
	});

	it('creates an undefined readable store', () => {
		const store = readable();

		const values: unknown[] = [];

		const unsubscribe = store.subscribe((value) => {
			values.push(value);
		});

		unsubscribe();

		assert.deepEqual(values, [undefined]);
	});

	it('creates a readable store without updater', () => {
		const store = readable(100);

		const values: number[] = [];

		const unsubscribe = store.subscribe((value) => {
			values.push(value);
		});

		unsubscribe();

		assert.deepEqual(values, [100]);
	});
});

/** @type {any} */
const fake_observable = {
	subscribe(fn: (value: any) => void) {
		fn(42);
		return {
			unsubscribe: () => {}
		};
	}
};

describe('derived', () => {
	it('maps a single store', () => {
		const a = writable(1);

		const b = derived(a, (n) => n * 2);

		const values: number[] = [];

		const unsubscribe = b.subscribe((value) => {
			values.push(value as number);
		});

		a.set(2);
		assert.deepEqual(values, [2, 4]);

		unsubscribe();

		a.set(3);
		assert.deepEqual(values, [2, 4]);
	});

	it('maps multiple stores', () => {
		const a = writable(2);
		const b = writable(3);

		const c = derived([a, b], ([a, b]) => a * b);

		const values: number[] = [];

		const unsubscribe = c.subscribe((value) => {
			values.push(value as number);
		});

		a.set(4);
		b.set(5);
		assert.deepEqual(values, [6, 12, 20]);

		unsubscribe();

		a.set(6);
		assert.deepEqual(values, [6, 12, 20]);
	});

	it('rolls back input subscriptions when the initial sync throws', () => {
		const count = writable(1);
		let should_throw = true;

		const doubled = derived(count, (n) => {
			if (should_throw) {
				throw new Error('boom');
			}

			return { n: n * 2 };
		});

		assert.throws(() => doubled.subscribe(() => {}), /boom/);

		should_throw = false;

		const values: { n: number }[] = [];

		const unsubscribe = doubled.subscribe((value) => {
			values.push(value);
		});

		count.set(2);

		assert.deepEqual(values, [{ n: 2 }, { n: 4 }]);

		unsubscribe();

		count.set(3);

		assert.deepEqual(values, [{ n: 2 }, { n: 4 }]);
	});

	it('rolls back earlier inputs when a later input subscription throws', () => {
		let starts = 0;
		let stops = 0;

		const a = writable(1, () => {
			starts += 1;

			return () => {
				stops += 1;
			};
		});

		let should_throw = true;
		const b = writable(2);

		const flaky = {
			subscribe(run: (value: number) => void) {
				if (should_throw) {
					throw new Error('boom');
				}

				return b.subscribe(run);
			}
		};

		const sum = derived([a, flaky], ([a, b]) => ({ total: a + b }));

		assert.throws(() => sum.subscribe(() => {}), /boom/);
		assert.equal(starts, 1);
		assert.equal(stops, 1);

		should_throw = false;

		const values: { total: number }[] = [];

		const unsubscribe = sum.subscribe((value) => {
			values.push(value);
		});

		assert.equal(starts, 2);

		a.set(10);

		assert.deepEqual(values, [{ total: 3 }, { total: 12 }]);

		unsubscribe();

		assert.equal(stops, 2);

		a.set(20);

		assert.deepEqual(values, [{ total: 3 }, { total: 12 }]);
	});

	it('rolls back every input when an input teardown throws during a failed start', () => {
		let a_stops = 0;
		let b_stops = 0;

		const a = writable(1, () => () => {
			a_stops += 1;
			throw new Error('teardown');
		});

		const b = writable(2, () => () => {
			b_stops += 1;
		});

		const sum = derived([a, b], () => {
			throw new Error('boom');
		});

		assert.throws(() => sum.subscribe(() => {}), /boom/);
		assert.equal(a_stops, 1);
		assert.equal(b_stops, 1);
	});

	it('rolls back every input when an input teardown throws and the initial subscriber throws', () => {
		const a = writable(1, () => () => {
			throw new Error('teardown');
		});

		let b_stops = 0;
		const b = writable(2, () => () => {
			b_stops += 1;
		});

		const sum = derived([a, b], ([x, y]) => ({ total: x + y }));

		assert.throws(
			() =>
				sum.subscribe(() => {
					throw new Error('boom');
				}),
			/boom/
		);
		assert.equal(b_stops, 1);

		const seen: number[] = [];
		const unsubscribe = sum.subscribe((value) => seen.push(value.total));
		b.set(3);

		// the leaked input subscription must not deliver a second time
		assert.deepEqual(seen, [3, 4]);

		assert.throws(() => unsubscribe(), /teardown/);
	});

	it('attempts every teardown on unsubscribe and does not swallow teardown errors', () => {
		let b_stops = 0;
		let mapper_cleanups = 0;

		const a = writable(1, () => () => {
			throw new Error('teardown');
		});
		const b = writable(2, () => () => {
			b_stops += 1;
		});

		const sum = derived([a, b], ([x, y], set) => {
			set(x + y);
			return () => {
				mapper_cleanups += 1;
			};
		});

		const unsubscribe = sum.subscribe(() => {});

		assert.throws(() => unsubscribe(), /teardown/);
		assert.equal(b_stops, 1);
		assert.equal(mapper_cleanups, 1);
	});

	it('restarts when a retry subscribes from input cleanup after a failed start', () => {
		const reconnect = writable(false);
		let starts = 0;

		const raw = writable('', (set) => {
			if (++starts > 1) set('1');
			return () => reconnect.set(true);
		});

		const parsed = derived(raw, (text) => JSON.parse(text));
		const seen: string[] = [];

		reconnect.subscribe((retry) => {
			if (retry) parsed.subscribe((value) => seen.push(String(value)));
		});

		assert.throws(() => get(parsed));
		raw.set('2');

		assert.equal(starts, 2);
		assert.deepEqual(seen, ['1', '2']);
	});

	it('restarts synchronously when a cleanup retry subscribes through another derived store', () => {
		const reconnect = writable(false);
		let starts = 0;

		const raw = writable('', (set) => {
			if (++starts > 1) set('1');
			return () => reconnect.set(true);
		});

		const parsed = derived(raw, (text) => JSON.parse(text));
		const doubled = derived(parsed, (n) => n * 2);
		const seen: string[] = [];

		reconnect.subscribe((retry) => {
			if (retry) doubled.subscribe((value) => seen.push(String(value)));
		});

		assert.throws(() => get(parsed));
		raw.set('2');

		// the retry must not compute with an uninitialized input (NaN)
		assert.deepEqual(seen, ['2', '4']);
	});

	it('restarts when a cleanup retry subscribes through an intermediate derived store', () => {
		const reconnect = writable(false);
		let starts = 0;

		const raw = writable('', (set) => {
			if (++starts > 1) set('1');
			return () => reconnect.set(true);
		});

		const trimmed = derived(raw, (text) => text.trim());
		const parsed = derived(trimmed, (text) => JSON.parse(text));
		const seen: string[] = [];

		reconnect.subscribe((retry) => {
			if (retry) parsed.subscribe((value) => seen.push(String(value)));
		});

		assert.throws(() => get(parsed));
		raw.set('2');

		assert.equal(starts, 2);
		assert.deepEqual(seen, ['1', '2']);
	});

	it('restarts when a cleanup retry resubscribes to the outer derived store', () => {
		const reconnect = writable(false);
		let starts = 0;

		const raw = writable('', (set) => {
			if (++starts > 1) set('1');
			return () => reconnect.set(true);
		});

		const parsed = derived(raw, (text) => JSON.parse(text));
		const doubled = derived(parsed, (n) => n * 2);
		const seen: string[] = [];

		reconnect.subscribe((retry) => {
			if (retry) doubled.subscribe((value) => seen.push(String(value)));
		});

		// the retry targets the same store that is still starting, so the
		// failed chain must unwind before the input cleanup signals it
		assert.throws(() => get(doubled));
		raw.set('2');

		assert.equal(starts, 2);
		assert.deepEqual(seen, ['2', '4']);
	});

	it('does not run the mapper cleanup twice when recomputation throws', () => {
		const raw = writable('1');
		let starts = 0;
		let stops = 0;

		const parsed = derived(raw, (text, set) => {
			set(JSON.parse(text));
			starts += 1;
			return () => {
				stops += 1;
			};
		});

		assert.throws(() => parsed.subscribe(() => raw.set('')));

		assert.equal(starts, 1);
		assert.equal(stops, 1);
	});

	it('passes optional set function', () => {
		const number = writable(1);
		const evens = derived(
			number,
			(n, set) => {
				if (n % 2 === 0) set(n);
			},
			0
		);

		const values: number[] = [];

		const unsubscribe = evens.subscribe((value) => {
			values.push(value);
		});

		number.set(2);
		number.set(3);
		number.set(4);
		number.set(5);
		assert.deepEqual(values, [0, 2, 4]);

		unsubscribe();

		number.set(6);
		number.set(7);
		number.set(8);
		assert.deepEqual(values, [0, 2, 4]);
	});

	it('passes optional set and update functions', () => {
		const number = writable(1);
		const evensAndSquaresOf4 = derived(
			number,
			(n, set, update) => {
				if (n % 2 === 0) set(n);
				if (n % 4 === 0) update((n) => n * n);
			},
			0
		);

		const values: number[] = [];

		const unsubscribe = evensAndSquaresOf4.subscribe((value) => {
			values.push(value);
		});

		number.set(2);
		number.set(3);
		number.set(4);
		number.set(5);
		number.set(6);
		assert.deepEqual(values, [0, 2, 4, 16, 6]);

		number.set(7);
		number.set(8);
		number.set(9);
		number.set(10);
		assert.deepEqual(values, [0, 2, 4, 16, 6, 8, 64, 10]);

		unsubscribe();

		number.set(11);
		number.set(12);
		assert.deepEqual(values, [0, 2, 4, 16, 6, 8, 64, 10]);
	});

	it('prevents glitches', () => {
		const lastname = writable('Jekyll');

		const firstname = derived(lastname, (n) => (n === 'Jekyll' ? 'Henry' : 'Edward'));

		const fullname = derived([firstname, lastname], (names) => names.join(' '));

		const values: string[] = [];

		const unsubscribe = fullname.subscribe((value) => {
			values.push(value as string);
		});

		lastname.set('Hyde');

		assert.deepEqual(values, ['Henry Jekyll', 'Edward Hyde']);

		unsubscribe();
	});

	it('prevents diamond dependency problem', () => {
		const count = writable(0);

		const values: string[] = [];

		const a = derived(count, ($count) => {
			return 'a' + $count;
		});

		const b = derived(count, ($count) => {
			return 'b' + $count;
		});

		const combined = derived([a, b], ([a, b]) => {
			return a + b;
		});

		const unsubscribe = combined.subscribe((v) => {
			values.push(v as string);
		});

		assert.deepEqual(values, ['a0b0']);

		count.set(1);
		assert.deepEqual(values, ['a0b0', 'a1b1']);

		unsubscribe();
	});

	it('prevents glitches with more than 32 inputs', () => {
		const count = writable(0);
		const stores = Array.from({ length: 33 }, () => derived(count, (n) => n));
		const total = derived(stores, (values) => values.reduce((a, b) => a + b));
		const values: number[] = [];
		const unsubscribe = total.subscribe((value) => values.push(value));

		count.set(1);
		assert.deepEqual(values, [0, 33]);

		unsubscribe();
	});

	it('derived dependency does not update and shared ancestor updates', () => {
		const root = writable({ a: 0, b: 0 });

		const values: string[] = [];

		const a = derived(root, ($root) => {
			return 'a' + $root.a;
		});

		const b = derived([a, root], ([$a, $root]) => {
			return 'b' + $root.b + $a;
		});

		const unsubscribe = b.subscribe((v) => {
			values.push(v as string);
		});

		assert.deepEqual(values, ['b0a0']);

		root.set({ a: 0, b: 1 });
		assert.deepEqual(values, ['b0a0', 'b1a0']);

		unsubscribe();
	});

	it('is updated with safe_not_equal logic', () => {
		const arr = [0];

		const number = writable(1);

		const numbers = derived(number, ($number) => {
			arr[0] = $number;
			return arr;
		});

		const concatenated: number[] = [];

		const unsubscribe = numbers.subscribe((value) => {
			concatenated.push(...(value as number[]));
		});

		number.set(2);
		number.set(3);

		assert.deepEqual(concatenated, [1, 2, 3]);

		unsubscribe();
	});

	it('calls a cleanup function', () => {
		const num = writable(1);

		const values: number[] = [];
		const cleaned_up: number[] = [];

		const d = derived(num, ($num, set) => {
			set($num * 2);

			return function cleanup() {
				cleaned_up.push($num);
			};
		});

		num.set(2);

		const unsubscribe = d.subscribe((value) => {
			values.push(value as number);
		});

		num.set(3);
		num.set(4);

		assert.deepEqual(values, [4, 6, 8]);
		assert.deepEqual(cleaned_up, [2, 3]);

		unsubscribe();

		assert.deepEqual(cleaned_up, [2, 3, 4]);
	});

	it('discards non-function return values', () => {
		const num = writable(1);

		const values: number[] = [];

		// @ts-expect-error TODO feels like inference should work here
		const d = derived(num, ($num, set) => {
			set($num * 2);
			return {};
		});

		num.set(2);

		const unsubscribe = d.subscribe((value) => {
			values.push(value as number);
		});

		num.set(3);
		num.set(4);

		assert.deepEqual(values, [4, 6, 8]);

		unsubscribe();
	});

	it('allows derived with different types', () => {
		const a = writable('one');
		const b = writable(1);

		const c = derived([a, b], ([a, b]) => `${a} ${b}`);

		assert.deepEqual(get(c), 'one 1');

		a.set('two');
		b.set(2);
		assert.deepEqual(get(c), 'two 2');
	});

	it('works with RxJS-style observables', () => {
		// @ts-expect-error TODO feels like inference should work here
		const d = derived(fake_observable, (_) => _);
		assert.equal(get(d), 42);
	});

	it("doesn't restart when unsubscribed from another store with a shared ancestor", () => {
		const a = writable(true);
		let b_started = false;

		const b = derived(a, (_, __) => {
			b_started = true;
			return () => {
				assert.equal(b_started, true);
				b_started = false;
			};
		});

		const c = derived(a, ($a, set) => {
			if ($a) return b.subscribe(set);
		});

		c.subscribe(() => {});
		a.set(false);
		assert.equal(b_started, false);
	});

	it('keeps updating after an earlier subscriber of an input throws', () => {
		const a = writable(0);
		const b = writable(0);
		const values: number[] = [];
		const error = new Error('subscriber failed');

		a.subscribe((value) => {
			if (value === 1) throw error;
		});
		derived([a, b], ([$a, $b]) => $a + $b).subscribe((value) => values.push(value));

		assert.throws(() => a.set(1), error);
		assert.deepEqual(values, [0, 1]);

		b.set(10);
		b.set(20);
		assert.deepEqual(values, [0, 1, 11, 21]);
	});

	it('keeps updating after an input subscriber invalidator throws', () => {
		const a = writable(0);
		const b = writable(0);
		const sums: number[] = [];
		const values: number[] = [];
		const error = new Error('subscriber invalidation failed');

		derived([a, b], ([$a, $b]) => $a + $b).subscribe((value) => sums.push(value));
		a.subscribe(
			(value) => values.push(value),
			() => {
				throw error;
			}
		);

		assert.throws(() => a.set(1), error);
		b.set(10);

		assert.deepEqual(sums, [0, 1, 11]);
		assert.deepEqual(values, [0, 1]);
	});

	it('errors on undefined stores #1', () => {
		assert.throws(() => {
			// @ts-expect-error TODO feels like inference should work here
			derived(null, (n) => n);
		});
	});

	it('errors on undefined stores #2', () => {
		assert.throws(() => {
			const a = writable(1);
			// @ts-expect-error TODO feels like inference should work here
			derived([a, null, undefined], ([n]) => {
				return n * 2;
			});
		});
	});
});

describe('get', () => {
	it('gets the current value of a store', () => {
		const store = readable(42, () => {});
		assert.equal(get(store), 42);
	});

	it('works with RxJS-style observables', () => {
		assert.equal(get(fake_observable as unknown as Readable<number>), 42);
	});
});

describe('readonly', () => {
	it('makes a store readonly', () => {
		const writableStore = writable(1);
		const readableStore = readonly(writableStore);

		assert.equal(get(readableStore), get(writableStore));

		writableStore.set(2);

		assert.equal(get(readableStore), 2);
		assert.equal(get(readableStore), get(writableStore));

		// @ts-ignore
		assert.throws(() => readableStore.set(3));
	});
});

describe('toStore', () => {
	it('creates a readable store from state', () => {
		const count = source(0);

		const store = toStore(() => $.get(count));

		const log: number[] = [];

		const unsubscribe = store.subscribe((value) => {
			log.push(value);
		});

		assert.deepEqual(log, [0]);

		set(count, 1);
		flushSync();
		assert.deepEqual(log, [0, 1]);

		unsubscribe();
	});

	it('creates a writable store from state', () => {
		const count = source(0);

		const store = toStore(
			() => $.get(count),
			(v) => set(count, v)
		);

		const log: number[] = [];

		const unsubscribe = store.subscribe((value) => {
			log.push(value);
		});

		assert.deepEqual(log, [0]);

		set(count, 1);
		flushSync();
		assert.deepEqual(log, [0, 1]);

		store.set(2);
		assert.equal($.get(count), 2);

		unsubscribe();
	});
});

describe('fromStore', () => {
	it('creates state from a writable store', () => {
		const store = writable(0);

		const count = fromStore(store);

		assert.equal(count.current, 0);

		const log: number[] = [];

		const teardown = effect_root(() => {
			render_effect(() => {
				log.push(count.current);
			});
		});

		assert.deepEqual(log, [0]);

		store.set(1);
		flushSync();
		assert.deepEqual(log, [0, 1]);

		count.current = 2;
		flushSync();
		assert.deepEqual(log, [0, 1, 2]);

		assert.equal(get(store), 2);

		teardown();
	});

	it('creates state from a writable store that updates after timeout', async () => {
		const wait = () => new Promise((resolve) => setTimeout(resolve, 100));
		const store = {
			subscribe: (cb: any) => {
				// new object each time to force updates of underlying signals,
				// to test the whole thing doesn't rerun more often than it should
				setTimeout(() => cb({}), 0);
				return () => {};
			}
		};

		const count = fromStore(store);
		const log: any[] = [];

		const teardown = effect_root(() => {
			render_effect(() => {
				log.push(count.current);
			});
		});

		await wait();

		assert.deepEqual(log, [undefined, {}]);

		teardown();
	});

	it('creates state from an RxJS-style store', () => {
		let subscribers = 0;
		const store = {
			subscribe: (cb: (value: number) => void) => {
				subscribers += 1;
				cb(42);
				return { unsubscribe: () => (subscribers -= 1) };
			}
		};

		const count = fromStore(store as unknown as Readable<number>);
		const log: number[] = [];

		const teardown = effect_root(() => {
			render_effect(() => {
				log.push(count.current);
			});
		});

		assert.deepEqual(log, [42]);
		assert.equal(subscribers, 1);

		teardown();
		flushSync();
		assert.equal(subscribers, 0);
	});

	it('creates state from a readable store', () => {
		const store = readable(0);

		const count = fromStore(store);

		assert.equal(count.current, 0);

		assert.throws(
			// @ts-expect-error property is readonly
			() => (count.current += 1),
			'Cannot set property current of #<Object> which has only a getter'
		);
	});
});
