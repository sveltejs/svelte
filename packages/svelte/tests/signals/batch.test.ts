import { assert, it } from 'vitest';
import { push, pop } from '../../src/internal/client/context';
import {
	disable_async_mode_flag,
	enable_async_mode_flag,
	enable_legacy_mode_flag
} from '../../src/internal/flags';
import { Batch, flushSync } from '../../src/internal/client/reactivity/batch';
import { increment_pending } from '../../src/internal/client/reactivity/async';
import {
	block,
	branch,
	effect,
	effect_root,
	render_effect
} from '../../src/internal/client/reactivity/effects';
import { internal_set, source, state, set } from '../../src/internal/client/reactivity/sources';
import { derived } from '../../src/internal/client/reactivity/deriveds';
import { get } from '../../src/internal/client/runtime';
import { ASYNC } from '../../src/internal/client/constants';
import { UNINITIALIZED } from '../../src/constants';
import type { Effect, Source } from '../../src/internal/client/types';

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

function count_map_iterations<K, V>(map: Map<K, V>) {
	const counter = { count: 0 };
	const orig_keys = map.keys.bind(map);
	const orig_iter = map[Symbol.iterator].bind(map);

	Object.defineProperty(map, 'keys', {
		configurable: true,
		value: function* () {
			for (const k of orig_keys()) {
				counter.count++;
				yield k;
			}
		}
	});

	Object.defineProperty(map, Symbol.iterator, {
		configurable: true,
		value: function* () {
			for (const entry of orig_iter()) {
				counter.count++;
				yield entry;
			}
		}
	});

	return counter;
}

function count_reactions_reads(signals: Source<any>[]) {
	const counter = { count: 0 };
	for (const signal of signals) {
		let value = signal.reactions;
		Object.defineProperty(signal, 'reactions', {
			configurable: true,
			get() {
				counter.count++;
				return value;
			},
			set(next) {
				value = next;
			}
		});
	}
	return counter;
}

function count_parent_walks(effects: Effect[]) {
	const counter = { count: 0 };
	for (const e of effects) {
		let value = e.parent;
		Object.defineProperty(e, 'parent', {
			configurable: true,
			get() {
				counter.count++;
				return value;
			},
			set(next) {
				value = next;
			}
		});
	}
	return counter;
}

it('interleaved first-value async results across pending batches do linear work', () => {
	enable_async_mode_flag();
	push({}, true);

	const count = 80;
	const trigger_a = state(false);
	const trigger_b = state(false);
	const signals_a: Source<any>[] = [];
	const signals_b: Source<any>[] = [];
	const observed_a: number[] = [];
	const observed_b: number[] = [];
	let release_a = () => {};
	let release_b = () => {};
	let batch_a: Batch | null = null;
	let batch_b: Batch | null = null;

	const destroy = effect_root(() => {
		block(() => {
			if (get(trigger_a)) {
				release_a = increment_pending();
				for (let i = 0; i < count; i++) {
					const s = source<any>(UNINITIALIZED);
					s.f |= ASYNC;
					signals_a.push(s);
					render_effect(() => {
						const v = get(s);
						if (v !== UNINITIALIZED) observed_a.push(v);
					});
				}
			}
		});

		block(() => {
			if (get(trigger_b)) {
				release_b = increment_pending();
				for (let i = 0; i < count; i++) {
					const s = source<any>(UNINITIALIZED);
					s.f |= ASYNC;
					signals_b.push(s);
					render_effect(() => {
						const v = get(s);
						if (v !== UNINITIALIZED) observed_b.push(v);
					});
				}
			}
		});
	});
	pop();

	try {
		flushSync();

		internal_set(trigger_a, true);
		batch_a = Batch.ensure();
		batch_a.flush();

		internal_set(trigger_b, true);
		batch_b = Batch.ensure();
		batch_b.flush();

		const reactions_a = count_reactions_reads(signals_a);
		const reactions_b = count_reactions_reads(signals_b);
		const iter_a = count_map_iterations(batch_a.current);
		const iter_b = count_map_iterations(batch_b.current);

		for (let i = 0; i < count; i++) {
			batch_a.capture(signals_a[i], i, false);
			batch_a.flush();

			batch_b.capture(signals_b[i], i, false);
			batch_b.flush();
		}

		assert.isAtMost(reactions_a.count + reactions_b.count, count * 4);
		assert.isAtMost(iter_a.count + iter_b.count, count * 4);

		release_a();
		batch_a.flush();
		release_b();
		batch_b.flush();

		assert.equal(observed_a.length, count);
		assert.equal(observed_b.length, count);
	} finally {
		batch_a?.discard();
		batch_b?.discard();
		destroy();
		disable_async_mode_flag();
	}
});

it('deferred post-commit effects are not re-traversed on every intermediate flush', () => {
	enable_async_mode_flag();
	push({}, true);

	const count = 80;
	const trigger = state(false);
	const values = Array.from({ length: count }, () => state(0));
	const tracked_effects: Effect[] = [];
	const seen: number[] = [];
	let release = () => {};
	let batch: Batch | null = null;

	const destroy = effect_root(() => {
		block(() => {
			if (get(trigger)) {
				release = increment_pending();
			}
		});

		for (let i = 0; i < count; i++) {
			tracked_effects.push(
				render_effect(() => {
					const v = get(values[i]);
					if (v > 0) seen.push(v);
				})
			);
		}
	});
	pop();

	try {
		flushSync();

		internal_set(trigger, true);
		batch = Batch.ensure();
		batch.flush();

		const walks = count_parent_walks(tracked_effects);

		for (let i = 0; i < count; i++) {
			batch.capture(values[i], i + 1, false);
			batch.flush();
		}

		// Deferred render effects should stay parked until the batch is ready to commit.
		assert.equal(seen.length, 0);
		assert.isAtMost(walks.count, count * 4);

		release();
		batch.flush();

		assert.equal(seen.length, count);
	} finally {
		batch?.discard();
		destroy();
		disable_async_mode_flag();
	}
});

it('revalidating a shared source in a deep branch tree memoizes skipped checks', () => {
	enable_async_mode_flag();
	push({}, true);

	const depth = 80;
	const shared = state(0);
	const other = state(0);
	const branches: Effect[] = [];
	let release_a = () => {};
	let release_b = () => {};
	let batch_a: Batch | null = null;
	let batch_b: Batch | null = null;

	function nest(level: number) {
		const b = branch(() => {
			render_effect(() => {
				get(shared);
			});
			if (level > 1) nest(level - 1);
		});
		branches.push(b);
	}

	const destroy = effect_root(() => {
		block(() => {
			if (get(shared) > 0) release_a = increment_pending();
		});
		block(() => {
			if (get(other) > 0) release_b = increment_pending();
		});
		nest(depth);
	});
	pop();

	try {
		flushSync();

		internal_set(shared, 1);
		batch_a = Batch.ensure();
		batch_a.flush();

		internal_set(other, 1);
		batch_b = Batch.ensure();
		batch_b.flush();

		const walks = count_parent_walks(branches);

		// Switching back to batch_a triggers #revalidate(shared) across all `depth` nested effects.
		// Without memoization this walks O(depth^2) ancestors (~3200); with memoization each branch is walked once.
		batch_a.flush();
		assert.isAtMost(walks.count, depth * 4);

		release_a();
		batch_a.flush();
		release_b();
		batch_b.flush();
	} finally {
		batch_a?.discard();
		batch_b?.discard();
		destroy();
		disable_async_mode_flag();
	}
});

it('revalidates reactions created in another batch view reading a first-value async result', () => {
	enable_async_mode_flag();
	push({}, true);

	const trigger_a = state(false);
	const x = state(0);
	const first_async = source<any>(UNINITIALIZED);
	first_async.f |= ASYNC;

	let release_a = () => {};
	let release_b = () => {};
	let batch_a: Batch | null = null;
	let batch_b: Batch | null = null;
	let host_branch: Effect | null = null;
	const block_log: string[] = [];
	const render_log: string[] = [];

	const destroy = effect_root(() => {
		host_branch = branch(() => {
			block(() => {
				if (get(trigger_a)) release_a = increment_pending();
			});
			block(() => {
				if (get(x) > 0) release_b = increment_pending();
			});
		});
	});
	pop();

	try {
		flushSync();

		internal_set(trigger_a, true);
		batch_a = Batch.ensure();
		batch_a.flush();

		// Batch A supplies the first value of `first_async` while staying deferred.
		batch_a.capture(first_async, 'ready', false);
		batch_a.flush();

		// Batch B writes `x = 1` while staying deferred.
		internal_set(x, 1);
		batch_b = Batch.ensure();
		assert.notEqual(batch_b, batch_a);
		batch_b.flush();

		// While Batch B's view is active, new reactions subscribe to both `first_async` and `x`.
		// They initially evaluate against Batch B's view (`x = 1`).
		let destroy_late = () => {};
		batch_b.with_view(() => {
			push({}, true);
			destroy_late = effect_root(() => {
				block(() => {
					block_log.push(`${get(first_async)}:${get(x)}`);
				});
				render_effect(() => {
					render_log.push(`${get(first_async)}:${get(x)}`);
				});
			});
			pop();
		});
		batch_b.deactivate();

		assert.deepEqual(block_log, ['ready:1']);
		assert.deepEqual(render_log, ['ready:1']);
		assert.isNotNull(host_branch);

		// Batch A now commits first: in A's view `x` is still 0, so both reactions must revalidate.
		// After A commits, B rebases immediately (re-running the block effect with `x = 1`, while
		// B's render effect stays deferred until B commits).
		release_a();
		batch_a.flush();
		assert.deepEqual(block_log, ['ready:1', 'ready:0', 'ready:1']);
		assert.deepEqual(render_log, ['ready:1', 'ready:0']);

		// Batch B now commits: the deferred render effect updates to `x = 1`.
		release_b();
		batch_b.flush();
		assert.deepEqual(block_log, ['ready:1', 'ready:0', 'ready:1']);
		assert.deepEqual(render_log, ['ready:1', 'ready:0', 'ready:1']);

		destroy_late();
	} finally {
		batch_a?.discard();
		batch_b?.discard();
		destroy();
		disable_async_mode_flag();
	}
});

it('revalidates reactions reading a transitive derived of a first-value async result from another view', () => {
	enable_async_mode_flag();
	push({}, true);

	const trigger_a = state(false);
	const x = state(0);
	const first_async = source<any>(UNINITIALIZED);
	first_async.f |= ASYNC;
	const d1 = derived(() => `${get(first_async)}!`);
	const d2 = derived(() => `${get(d1)}?`);

	let release_a = () => {};
	let release_b = () => {};
	let batch_a: Batch | null = null;
	let batch_b: Batch | null = null;
	const render_log: string[] = [];

	const destroy = effect_root(() => {
		block(() => {
			if (get(trigger_a)) release_a = increment_pending();
		});
		block(() => {
			if (get(x) > 0) release_b = increment_pending();
		});
	});
	pop();

	try {
		flushSync();

		internal_set(trigger_a, true);
		batch_a = Batch.ensure();
		batch_a.flush();

		batch_a.capture(first_async, 'ready', false);
		batch_a.flush();

		// Evaluate d1 and d2 cleanly inside Batch A's own view first.
		batch_a.with_view(() => {
			assert.equal(get(d2), 'ready!?');
		});
		batch_a.deactivate();

		internal_set(x, 1);
		batch_b = Batch.ensure();
		assert.notEqual(batch_b, batch_a);
		batch_b.flush();

		// In Batch B's view, a new reaction reads the already-clean transitive derived `d2` plus `x`.
		let destroy_late = () => {};
		batch_b.with_view(() => {
			push({}, true);
			destroy_late = effect_root(() => {
				render_effect(() => {
					render_log.push(`${get(d2)}:${get(x)}`);
				});
			});
			pop();
		});
		batch_b.deactivate();

		assert.deepEqual(render_log, ['ready!?:1']);

		// Batch A commits first and must still discover and revalidate the reaction with `x = 0`.
		release_a();
		batch_a.flush();
		assert.deepEqual(render_log, ['ready!?:1', 'ready!?:0']);

		release_b();
		batch_b.flush();
		assert.deepEqual(render_log, ['ready!?:1', 'ready!?:0', 'ready!?:1']);

		destroy_late();
	} finally {
		batch_a?.discard();
		batch_b?.discard();
		destroy();
		disable_async_mode_flag();
	}
});

it('revalidates block effects when a batch with first-value async results merges into an earlier batch', () => {
	enable_async_mode_flag();
	push({}, true);

	const shared = state(0);
	const first_async = source<any>(UNINITIALIZED);
	first_async.f |= ASYNC;

	let release_a = () => {};
	let batch_a: Batch | null = null;
	let batch_b: Batch | null = null;
	const seen_batches: number[] = [];

	const destroy = effect_root(() => {
		block(() => {
			if (get(shared) === 1) release_a = increment_pending();
		});
		block(() => {
			const v = get(first_async);
			if (v !== UNINITIALIZED) {
				seen_batches.push(Batch.ensure().id);
			}
		});
	});
	pop();

	try {
		flushSync();

		internal_set(shared, 1);
		batch_a = Batch.ensure();
		batch_a.flush();

		// Batch B writes `shared` (intersecting A) and supplies the first value of `first_async`.
		internal_set(shared, 2);
		batch_b = Batch.ensure();
		batch_b.capture(first_async, 'ok', false);
		// Flushing B merges it into earlier intersecting batch A and re-processes A.
		batch_b.flush();

		assert.equal(batch_b.merged, batch_a);
		// The block effect must have re-run under batch A after the merge.
		assert.include(seen_batches, batch_a.id);

		release_a();
		batch_a.flush();
		assert.equal(batch_a.linked, false);
	} finally {
		batch_a?.discard();
		batch_b?.discard();
		destroy();
		disable_async_mode_flag();
	}
});

it('skips deferred post-commit effects whose branch is skipped before commit', () => {
	enable_async_mode_flag();
	push({}, true);

	const trigger = state(false);
	const value = state(0);
	let release = () => {};
	let batch: Batch | null = null;
	let skipped_branch: Effect | null = null;
	const log: string[] = [];

	const destroy = effect_root(() => {
		block(() => {
			if (get(trigger)) release = increment_pending();
		});

		skipped_branch = branch(() => {
			render_effect(() => {
				const v = get(value);
				if (v > 0) log.push(`render:${v}`);
			});
			effect(() => {
				const v = get(value);
				if (v > 0) log.push(`effect:${v}`);
			});
		});
	});
	pop();

	try {
		flushSync();

		internal_set(trigger, true);
		batch = Batch.ensure();
		batch.flush();

		batch.capture(value, 1, false);
		batch.flush();
		assert.deepEqual(log, []);

		// Skip the branch before commit: its deferred render and user effects must not run.
		batch.skip_effect(skipped_branch!);
		release();
		batch.flush();

		assert.deepEqual(log, []);
	} finally {
		batch?.discard();
		destroy();
		disable_async_mode_flag();
	}
});
