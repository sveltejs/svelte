import { assert, it } from 'vitest';
import { push, pop } from '../../src/internal/client/context';
import {
	disable_async_mode_flag,
	enable_async_mode_flag,
	enable_legacy_mode_flag
} from '../../src/internal/flags';
import { flushSync, fork } from '../../src/internal/client/reactivity/batch';
import { committed_runs, derived } from '../../src/internal/client/reactivity/deriveds';
import { block, effect, effect_root } from '../../src/internal/client/reactivity/effects';
import { state, set } from '../../src/internal/client/reactivity/sources';
import { get } from '../../src/internal/client/runtime';

enable_legacy_mode_flag();

it.each([false, true])(
	'keeps the winning fork’s result when an older fork commits last (nested: %s)',
	async (nested) => {
		enable_async_mode_flag();
		try {
			const a = state(0);
			const b = state(0);
			const input = nested ? derived(() => get(a)) : a;
			const copy = derived(() => ({ a: get(input) }));
			get(copy);
			flushSync();

			const older = fork(() => {
				set(b, 1); // keep this fork alive even when its write to a is superseded
				set(a, 2);
				get(copy);
			});
			let expected;
			const newer = fork(() => {
				set(a, 3);
				expected = get(copy);
			});

			await newer.commit();
			await older.commit();
			assert.equal(get(b), 1);
			assert.strictEqual(get(copy), expected);
		} finally {
			disable_async_mode_flag();
		}
	}
);

it('does not retain a previous global run after a fork releases it', async () => {
	enable_async_mode_flag();
	try {
		const a = state(0);
		const b = state(0);
		const copy = derived(() => ({ a: get(a) }));
		get(copy);
		flushSync();

		const pending = fork(() => set(b, 1));
		flushSync(() => set(a, 1));
		// This global run saves the previous one in the pending fork.
		fork(() => get(copy)).discard();
		await pending.commit();

		assert.equal(get(copy).a, 1);
		assert.isFalse(committed_runs.has(copy));
	} finally {
		disable_async_mode_flag();
	}
});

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
