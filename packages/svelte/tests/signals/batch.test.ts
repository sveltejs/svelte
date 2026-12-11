import { assert, it } from 'vitest';
import { push, pop } from '../../src/internal/client/context';
import {
	disable_async_mode_flag,
	enable_async_mode_flag,
	enable_legacy_mode_flag
} from '../../src/internal/flags';
import { Batch, flushSync } from '../../src/internal/client/reactivity/batch';
import { increment_pending } from '../../src/internal/client/reactivity/async';
import { block, branch, effect, effect_root } from '../../src/internal/client/reactivity/effects';
import { internal_set, state, set } from '../../src/internal/client/reactivity/sources';
import { get } from '../../src/internal/client/runtime';

enable_legacy_mode_flag();

it.each(['same', 'unresolved', 'before', 'after'] as const)(
	'keeps scheduled effects private after a deferred traversal error (observer root: %s)',
	(observer_root) => {
		const separate_root = observer_root !== 'same';
		enable_async_mode_flag();
		push({}, true);

		const trigger = state(false);
		const value = state(0);
		const other = state(0);
		const log: number[] = [];
		let throw_once = true;
		let decrement_pending = () => {};
		let batch: Batch | null = null;

		function observe() {
			block(() => {
				get(other);
			});
			effect(() => {
				log.push(get(value));
			});
		}

		const destroy_writer = effect_root(() => {
			block(() => {
				if (get(trigger) && throw_once) {
					throw_once = false;
					decrement_pending = increment_pending();
					internal_set(value, 1);
					throw new Error('expected failure');
				}
			});
			if (!separate_root) observe();
		});

		const destroy_observers = separate_root ? effect_root(observe) : () => {};
		pop();

		try {
			flushSync();
			assert.deepEqual(log, [0]);

			// Also cover newly scheduled work in roots that #resolve already marked,
			// whether or not they were traversed before the error.
			if (observer_root === 'before') internal_set(other, 1);
			internal_set(trigger, true);
			if (observer_root === 'after') internal_set(other, 1);
			batch = Batch.ensure();
			assert.throws(() => flushSync(), /expected failure/);
			assert.equal(batch.linked, true);
			assert.deepEqual(log, [0]);

			if (separate_root) {
				// Traversing the other root must not run the deferred batch's scheduled effect.
				flushSync(() => internal_set(other, 2));
				assert.deepEqual(log, [0]);
			}

			decrement_pending();
			batch.flush();
			assert.equal(batch.linked, false);
			assert.deepEqual(log, [0, 1]);
		} finally {
			batch?.discard();
			destroy_writer();
			destroy_observers();
			disable_async_mode_flag();
		}
	}
);

it.each([
	{ async: false, runes: false },
	{ async: false, runes: true },
	{ async: true, runes: false },
	{ async: true, runes: true }
])(
	'retains writes after a nested effect flush (async: $async, runes: $runes)',
	({ async, runes }) => {
		if (async) enable_async_mode_flag();
		push({}, runes);

		const trigger = state(0);
		const nested_trigger = state(0);
		const nested_value = state(0);
		const earlier = state(0);
		const show = state(true);
		const log: string[] = [];

		// A separate root ensures the nested flush doesn't also traverse the outer siblings.
		const destroy_nested = effect_root(() => {
			effect(() => {
				if (get(nested_trigger) === 1) set(nested_value, 42);
			});
		});

		const destroy = effect_root(() => {
			block(() => {
				get(show);
				return () => log.push(`${get(earlier)}:${get(show)}`);
			});

			effect(() => {
				if (get(trigger) === 1) {
					flushSync(() => set(nested_trigger, 1));
					set(earlier, 1);
					set(earlier, 2);
				}
			});

			effect(() => {
				if (get(trigger) === 1) set(show, false);
			});
		});
		pop();

		try {
			flushSync();
			flushSync(() => set(trigger, 1));
			assert.equal(get(nested_value), 42);
			assert.deepEqual(log, ['2:true']);
		} finally {
			destroy();
			destroy_nested();
			disable_async_mode_flag();
		}
	}
);

for (const async of [false, true]) {
	it.each([0, 1, 2])(
		`reschedules all resolved roots after root %s throws (async: ${async})`,
		(throwing_root) => {
			if (async) enable_async_mode_flag();
			push({}, true);

			const value = state(0);
			const logs: number[][] = [[], [], []];
			const destroy = logs.map((log, i) =>
				effect_root(() => {
					branch(() => {
						if (i === throwing_root) {
							block(() => {
								if (get(value) === 1) throw new Error('expected failure');
							});
						}
						effect(() => log.push(get(value)));
					});
				})
			);
			pop();

			try {
				flushSync();
				assert.deepEqual(logs, [[0], [0], [0]]);

				assert.throws(() => flushSync(() => set(value, 1)), /expected failure/);
				// An unhandled error aborts the flush, including effects already collected
				// from roots before the one that threw. Later writes must still reach them.
				assert.deepEqual(logs, [[0], [0], [0]]);

				flushSync(() => set(value, 2));
				assert.deepEqual(logs, [
					[0, 2],
					[0, 2],
					[0, 2]
				]);
				flushSync(() => set(value, 3));
				assert.deepEqual(logs, [
					[0, 2, 3],
					[0, 2, 3],
					[0, 2, 3]
				]);
			} finally {
				for (const fn of destroy) fn();
				disable_async_mode_flag();
			}
		}
	);
}
