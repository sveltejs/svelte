import { assert, it } from 'vitest';
import { push, pop } from '../../src/internal/client/context';
import {
	disable_async_mode_flag,
	enable_async_mode_flag,
	enable_legacy_mode_flag
} from '../../src/internal/flags';
import { Batch, flushSync } from '../../src/internal/client/reactivity/batch';
import { increment_pending } from '../../src/internal/client/reactivity/async';
import { block, effect, effect_root } from '../../src/internal/client/reactivity/effects';
import { internal_set, state, set } from '../../src/internal/client/reactivity/sources';
import { get } from '../../src/internal/client/runtime';

enable_legacy_mode_flag();

it.each([false, true])(
	'keeps scheduled effects private after a deferred traversal error (separate root: %s)',
	(separate_root) => {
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

			internal_set(trigger, true);
			batch = Batch.ensure();
			assert.throws(() => flushSync(), /expected failure/);
			assert.equal(batch.linked, true);
			assert.deepEqual(log, [0]);

			if (separate_root) {
				// Traversing the other root must not run the deferred batch's scheduled effect.
				flushSync(() => internal_set(other, 1));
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
