/** @import { Fork } from 'svelte' */
/** @import { BatchRecord, BatchValue, Derived, DerivedRecord, Effect, Reaction, Source, Value } from '#client' */
/** @import { Boundary } from '../dom/blocks/boundary.js' */
import {
	BLOCK_EFFECT,
	BRANCH_EFFECT,
	DESTROYED,
	DIRTY,
	EFFECT,
	INERT,
	ROOT_EFFECT,
	MAYBE_DIRTY,
	DERIVED,
	EAGER_EFFECT,
	ERROR_VALUE,
	REACTION_RAN,
	EFFECT_OFFSCREEN,
	ASSIGNED,
	ASYNC,
	REACTION_IS_UPDATING,
	BOUNDARY_EFFECT,
	EFFECT_POST_COMMIT
} from '#client/constants';
import { async_mode_flag, custom_renderers_flag } from '../../flags/index.js';
import { deferred, define_property } from '../../shared/utils.js';
import {
	active_effect,
	active_reaction,
	get,
	increment_write_version,
	invalidate_derived_checks,
	is_destroying_effect,
	is_dirty,
	is_outdated,
	promote_record,
	prune_edges,
	untrack,
	update_effect,
	write_version,
	abort_record
} from '../runtime.js';
import * as e from '../errors.js';
import * as w from '../warnings.js';
import { flush_tasks, queue_micro_task } from '../dom/task.js';
import { DEV } from 'esm-env';
import { invoke_error_boundary } from '../error-handling.js';
import {
	eager_effects,
	eager_effects_deferred,
	flush_eager_effects,
	source,
	increment
} from './sources.js';
import { eager_effect, eager_effects_used, unlink_effect } from './effects.js';
import { UNINITIALIZED } from '../../../constants.js';
import { set_signal_status, update_derived_status } from './status.js';
import { invariant } from '../../shared/dev.js';
import { OBSOLETE } from './deriveds.js';
import { is_runes } from '../context.js';
import { current_runner, merge_target } from './async.js';

/** @type {Batch | null} */
export let first_batch = null;

/** @type {Batch | null} */
let last_batch = null;

/** @type {Batch | null} */
export let current_batch = null;

/**
 * The batch currently being processed (see `#process`)
 * @type {Batch | null}
 */
export let processing_batch = null;

/**
 * Unpromoted first-value async sources (and deriveds computed from them solely in their
 * owning batch's view) mapped to the batch that owns them. As soon as another batch or the
 * real world observes or writes one of these signals, it is promoted into the owning batch's
 * `#revalidate_sources` so view switches re-validate its dependents.
 * @type {Map<Value, Batch> | null}
 */
export let first_async_owners = null;

/**
 * @typedef {Object} TeardownContext
 * @property {Map<Value, BatchValue>} reverted_values What teardowns see instead of the values sources hold: the values
 * from before the writes that caused the teardowns (the `previous` of the batch being processed, see `flush`). For
 * block effects that re-run right away because of a user effect's writes, also the writes of the effects that ran
 * before it in the same commit, which apply (see `flush_queued_effects`)
 * @property {Map<Derived, BatchValue> | null} derived_cache The values of deriveds in this view (see `runtime.js#teardown_view`),
 * until it changes
 * @property {TeardownContext | null} parent The context to restore after a nested flush or eager block
 */

/**
 * Effect teardowns revert the writes that caused them (see `runtime.js#teardown_view`).
 * (A teardown outside of a flush reverts nothing, but gets a context to cache its deriveds in, for as long as it
 * runs — see `execute_effect_teardown`)
 * @type {TeardownContext | null}
 */
export let teardown_context = null;

/** @param {TeardownContext | null} context */
export function set_teardown_context(context) {
	teardown_context = context;
}

/** @param {Map<Value, BatchValue>} [values] */
export function push_teardown_context(values) {
	var context = (teardown_context = {
		reverted_values: new Map(teardown_context?.reverted_values),
		derived_cache: null,
		parent: teardown_context
	});

	for (const [source, value] of values ?? []) context.reverted_values.set(source, value);

	return context;
}

/**
 * A write in a teardown remains visible after returning to an enclosing teardown view,
 * and the deriveds that teardowns evaluated may depend on it
 * @param {Value} source
 */
export function teardown_write(source) {
	for (var context = teardown_context; context !== null; context = context.parent) {
		context.reverted_values.delete(source);
		context.derived_cache?.clear();
	}
}

/**
 * When time travelling (i.e. working in one batch, while other batches
 * still have ongoing work), we ignore the real values of affected
 * signals in favour of their values within the batch — along with their
 * versions: the batch's writes, and the values from before the writes of
 * other batches, which its view of the world undoes (see `activate`).
 * `null` means that the real world (i.e. the latest values) applies.
 * Doesn't contain computed deriveds, these are in {@link view_cache}.
 * @type {Map<Value, BatchValue> | null}
 */
export let batch_values = null;

/**
 * The values of deriveds in the active view of the world, for as long as it is active (see `get_view`):
 * a record of a run (in which case `e` tells whether its value is an error), the derived itself if its
 * global state applies, or the write to it that holds (an assignment). Exists whenever `batch_values` does
 * @type {Map<Derived, Derived | DerivedRecord | BatchValue> | null}
 */
export let view_cache = null;

/**
 * The batch whose view of the world is active (see `activate`). Block and async
 * effects that run while it is processed, and deriveds evaluated with values
 * that are not the latest, are recorded in this batch
 * @type {Batch | null}
 */
export let view_batch = null;

/** @type {Effect | null} */
let last_scheduled_effect = null;

/**
 * Batches whose view of the world changed because another batch committed, and that
 * therefore need to be processed again once the current flush is done (see `#commit`)
 * @type {Set<Batch>}
 */
var rebases = new Set();

/**
 * Boundaries currently showing their `pending` snippet
 * @type {Set<Boundary>}
 */
export const pending_boundaries = new Set();

export let is_flushing_sync = false;

/**
 * During traversal, this is an array. Newly created effects are (if not immediately
 * executed) pushed to this array, rather than going through the scheduling
 * rigamarole that would cause another turn of the flush loop.
 * @type {Effect[] | null}
 */
export let collected_effects = null;

/**
 * An array of effects that are marked during traversal as a result of a `set`
 * (not `internal_set`) call. These will be added to the next batch and
 * trigger another `batch.process()`
 * @type {Effect[] | null}
 * @deprecated when we get rid of legacy mode and stores, we can get rid of this
 */
export let legacy_updates = null;

var flush_count = 0;

/** Sources whose DEV update counts and stack traces need resetting after the flush. @type {Set<Value>} */
export const source_stacks = new Set();

/**
 * A set of signals we have already seen while traversing in `batch.mark`.
 * Not always set to balance the common case of sources only having a couple
 * of (transitive) dependencies (where always creating a Set would be bad for perf)
 * with the edge case of extremely deep or wide dependency arrays with cycles.
 * @type {Set<any> | null}
 */
var seen = null;
/** Number of transitive dependencies, see {@link seen} for more info */
var count_deps = 0;

let uid = 1;

/** @type {number | null} */
let last_processed = null;

/**
 * Monotonically increasing stamp for each `#resolve`/`#traverse` pass. Stored in `effect.wv`
 * on `BRANCH_EFFECT` and `ROOT_EFFECT` nodes instead of mutating status flags, so skipped, detached,
 * inert, or erroring branches can never leak stale markers to subsequent passes.
 */
let traversal_version = 0;

/**
 * Stacks of active `#traverse` passes (`active_version_stack` is strictly increasing),
 * so a nested `ROOT_EFFECT` detached mid-traversal — including during a re-entrant
 * `flushSync` — is enqueued onto every enclosing pass that still has pending work in it.
 *
 * TODO once non-async mode is removed and `flushSync` is a no-op during traversal,
 * re-entrant `#traverse` can't happen: replace both stacks and the loop in
 * `enqueue_detached_root` with a single `active_roots` variable and
 * `if (active_roots !== null && effect.wv === traversal_version) active_roots.push(effect)`.
 * @type {Effect[][]}
 */
const active_roots_stack = [];

/** @type {number[]} */
const active_version_stack = [];

/**
 * If `effect` is a nested `ROOT_EFFECT` that was marked for one or more active traversal
 * passes, append it to each matching pass's root list so it still gets traversed after
 * being detached from its parent.
 * @param {Effect} effect
 */
export function enqueue_detached_root(effect) {
	for (let i = active_version_stack.length - 1; i >= 0; i--) {
		if (effect.wv >= active_version_stack[i]) {
			active_roots_stack[i].push(effect);
		}
	}
}

export class Batch {
	id = uid++;

	/** True as soon as `#process` was called */
	started = false;

	linked = true;

	/** @type {Batch | null} */
	prev = null;

	/** @type {Batch | null} */
	next = null;

	/** @type {Map<Effect, ReturnType<typeof deferred<any>>> | null} */
	async_deriveds = null;

	/**
	 * The current values (and their versions) of any sources that are updated in this batch,
	 * including deriveds that were overridden via assignment — until it commits them (see `#commit`).
	 * Its keys are those of `this.previous`, plus the sources this batch gave their first value. `e` says whether
	 * the value is an error
	 * @type {Map<Value, BatchValue>}
	 */
	current = new Map();

	/**
	 * The values (and their versions) of any sources that are updated in this batch _before_ those updates took place.
	 * For a derived, `assigned` says whether its value before was assigned, too (otherwise it was computed).
	 * A source that this batch gave its first value (e.g. an async expression that resolved for the first time) has
	 * no entry: there's no value from before it, so other views can't undo the write, and teardowns don't revert it.
	 * @type {Map<Value, BatchValue>}
	 */
	previous = new Map();

	/**
	 * Results of reactions that belong to this batch rather than to the real world:
	 * deriveds evaluated in this batch's view of the world with values that are not the
	 * latest ones, and block/async effects that ran while this batch was processed.
	 * Effect records become global state when the batch commits (see `promote_record`)
	 * @type {Map<Reaction, BatchRecord> | null}
	 */
	records = null;

	/**
	 * Earlier batches whose changes are part of this batch's view of the world, because
	 * they intersect with it (this batch will be merged into them, see `#merge`)
	 * @type {Batch[]}
	 */
	folded = [];

	/**
	 * When the batch is committed (and the DOM is updated), we need to remove old branches
	 * and append new ones by calling the functions added inside (if/each/key/etc) blocks.
	 * Each callback maps to the writes that apply in the teardowns it causes, if it was added
	 * while block effects re-ran eagerly (see `eager_block_writes`)
	 * @type {Map<(batch: Batch) => void, Map<Value, BatchValue> | null> | null}
	 */
	#commit_callbacks = null;

	/**
	 * If a fork is discarded, we need to destroy any effects that are no longer needed
	 * (see `#commit_callbacks`)
	 * @type {Map<(batch: Batch) => void, Map<Value, BatchValue> | null> | null}
	 */
	#discard_callbacks = null;

	/**
	 * Async effects that are currently in flight
	 * @type {Map<Effect, number> | null}
	 */
	#pending = null;

	/**
	 * Effects whose async work settled, waiting to be removed from `#pending`
	 * when this batch starts processing (so another batch flushing first doesn't
	 * treat this batch's boundary work as rendered before it flushes)
	 * @type {Effect[]}
	 */
	#decremented = [];

	/**
	 * A deferred that resolves when the batch is committed, used with `settled()`
	 * TODO replace with Promise.withResolvers once supported widely enough
	 * @type {{ promise: Promise<void>, resolve: (value?: any) => void, reject: (reason: unknown) => void } | null}
	 */
	#deferred = null;

	/**
	 * Effects to (re-)validate when this batch is processed next, and their status (DIRTY or MAYBE_DIRTY):
	 * those that were scheduled while it wasn't being processed (see {@link schedule}), and those whose run
	 * was deferred because it has pending work (see `#defer_effects`)
	 * @type {Map<Effect, number> | null}
	 */
	#unprocessed = null;

	/**
	 * Post-commit effects (user effects and non-block/non-async render effects) deferred until
	 * this batch is no longer blocked on pending async work. Kept separate from `#unprocessed`
	 * so intermediate flushes of a deferred batch don't repeatedly re-resolve and re-traverse them.
	 * @type {Map<Effect, number> | null}
	 */
	#deferred_effects = null;

	/**
	 * Subset of `this.current` whose values may differ from the real world (fork writes, assigned
	 * deriveds, writes superseded by a later batch). `activate()` seeds `batch_values` from this
	 * map instead of copying all of `this.current`.
	 * @type {Map<Value, BatchValue> | null}
	 */
	#overrides = null;

	/**
	 * Keys of `this.current` that at least one other linked batch also had in its `current`,
	 * so `#intersects` can skip scanning batch-exclusive first async results.
	 * @type {Set<Value> | null}
	 */
	#shared = null;

	/**
	 * Subset of `this.current` (plus any promoted deriveds) whose dependents need re-validation
	 * when processing switches back to this batch. Lazily initialized once this batch captures an
	 * unshared first-value async result; when `null`, `#revalidate` falls back to `this.current`.
	 * @type {Set<Value> | null}
	 */
	#revalidate_sources = null;

	/**
	 * Signals currently owned by this batch in {@link first_async_owners}.
	 * @type {Value[] | null}
	 */
	#first_async = null;

	/**
	 * Effects that were scheduled in this batch but not yet 'resolved' into the
	 * root effects that need to be flushed. Resolving — the upwards traversal that
	 * stamps ancestor branches/roots with the pass's `traversal_version` (see `#resolve`) —
	 * is deferred until the batch is processed.
	 * May contain duplicates — deduplication happens during resolving
	 * @type {Effect[]}
	 */
	#scheduled = [];

	/**
	 * Branches that still exist, but will be destroyed when this batch
	 * is committed — we skip over these during `#process`
	 * @type {Set<Effect> | null}
	 */
	#skipped_branches = null;

	/**
	 * Branches that this batch selected (see `unskip_effect`). A branch that is offscreen until
	 * it is committed (see `EFFECT_OFFSCREEN`) only exists in the views of the batches that selected it
	 * @type {Set<Effect> | null}
	 */
	#unskipped_branches = null;

	is_fork = false;

	/**
	 * The batch that this one was merged into, if any (see `#merge`). Its async work that is still in flight
	 * continues as part of that one
	 * @type {Batch | null}
	 */
	merged = null;

	/**
	 * Batches whose runs this batch aborted. Merge into them before waiting for pending work.
	 * Requests belong to this batch because a synchronous derived can abort outside traversal,
	 * before an unrelated batch is processed (e.g. a fork being committed).
	 * @type {Set<Batch> | null}
	 */
	merge_requests = null;

	#committed = false;

	#decrement_queued = false;

	constructor() {
		if (last_batch === null) {
			first_batch = last_batch = this;
		} else {
			last_batch.next = this;
			this.prev = last_batch;
		}

		last_batch = this;
	}

	#is_deferred() {
		if (!async_mode_flag) return false;

		if (this.is_fork) return true;

		if (this.#pending !== null) {
			for (const effect of this.#pending.keys()) {
				if (this.is_blocked_by(effect)) {
					return true;
				}
			}
		}

		return false;
	}

	/**
	 * Whether `effect` is a branch that this batch skips, that only exists offscreen for other batches,
	 * or that a batch whose writes are part of this batch's view skips (unless this batch selected it)
	 * @param {Effect} effect
	 */
	#skips(effect) {
		if ((effect.f & BRANCH_EFFECT) === 0) return false;

		if (this.#skipped_branches?.has(effect)) return true;
		if (this.#unskipped_branches?.has(effect)) return false;

		if ((effect.f & EFFECT_OFFSCREEN) !== 0) return true;

		for (var i = this.folded.length - 1; i >= 0; i--) {
			var batch = this.folded[i];
			if (batch.#skipped_branches?.has(effect)) return true;
			if (batch.#unskipped_branches?.has(effect)) return false;
		}

		return false;
	}

	/**
	 * Register a first-value async source (or a derived reading one in this batch's view)
	 * as owned by this batch in {@link first_async_owners}.
	 * @param {Value} value
	 */
	track_first_async(value) {
		if (!async_mode_flag) return;
		if (this.#revalidate_sources?.has(value)) return;

		var owners = (first_async_owners ??= new Map());
		var prev = owners.get(value);
		if (prev === this) return;

		if (prev !== undefined) {
			prev.promote_first_async(value);
			(this.#revalidate_sources ??= new Set()).add(value);
			return;
		}

		owners.set(value, this);
		(this.#first_async ??= []).push(value);
	}

	/**
	 * Promote `value` out of {@link first_async_owners} into `#revalidate_sources` so that
	 * subsequent switches back to this batch re-validate its dependents.
	 * @param {Value} value
	 */
	promote_first_async(value) {
		if (first_async_owners?.get(value) === this) {
			first_async_owners.delete(value);
		}

		if (this.linked && this.#revalidate_sources !== null) {
			this.#revalidate_sources.add(value);
		}
	}

	#clear_first_async() {
		if (this.#first_async !== null) {
			if (first_async_owners !== null) {
				for (var i = 0; i < this.#first_async.length; i++) {
					var value = this.#first_async[i];
					if (first_async_owners.get(value) === this) {
						first_async_owners.delete(value);
					}
				}
			}

			this.#first_async = null;
		}
	}

	/**
	 * Whether `effect` is inside a branch that this batch skips, i.e. doesn't exist in its view of the world
	 * @param {Effect} effect
	 */
	is_skipped(effect) {
		for (var e = /** @type {Effect | null} */ (effect); e !== null; e = e.parent) {
			if ((e.f & BRANCH_EFFECT) !== 0 && this.#skips(e)) return true;
		}

		return false;
	}

	/**
	 * Whether async work in `effect` holds up this batch — or, with `root`, the boundary whose content `root` is.
	 * It doesn't if the effect is inside a branch that this batch skips (the branch is going to be destroyed),
	 * or inside a boundary that is pending (which shows its pending snippet in the meantime).
	 * Unlike a skipped branch, the content of a pending boundary does exist in the view of the batch: its
	 * effects are still re-validated (see `#revalidate`), they just don't keep the batch from committing
	 * @param {Effect} effect
	 * @param {Effect | null} [root]
	 */
	is_blocked_by(effect, root = null) {
		if (!async_mode_flag) return false;

		var has_pending_boundaries = pending_boundaries.size > 0;

		for (var e = /** @type {Effect | null} */ (effect); e !== null && e !== root; e = e.parent) {
			var flags = e.f;
			if ((flags & BRANCH_EFFECT) !== 0 && this.#skips(e)) return false;

			if (
				has_pending_boundaries &&
				(flags & (BOUNDARY_EFFECT | DESTROYED)) === BOUNDARY_EFFECT &&
				/** @type {Boundary} */ (e.b).is_pending
			) {
				return false;
			}
		}

		// When `root` is provided, only effects inside that boundary can block it;
		// effects elsewhere walk up to `null`, so `e === root` is `false`.
		return e === root;
	}

	/**
	 * Whether `root` (a boundary's `#main_effect`) exists and has no blocking pending async work in this batch's view
	 * @param {Effect} root
	 */
	is_boundary_ready(root) {
		if (!async_mode_flag) return true;

		for (var e = /** @type {Effect | null} */ (root); e !== null; e = e.parent) {
			if ((e.f & (INERT | DESTROYED)) !== 0 || this.#skips(e)) return false;
		}

		for (var b = first_batch; b !== null; b = b.next) {
			// Uncommitted batches (forks, or batches blocked on work outside pending boundaries)
			// don't hold up revealing a boundary whose committed work is ready
			if ((b !== this && !b.#committed) || b.#pending === null) continue;

			for (const effect of b.#pending.keys()) {
				if (this.is_blocked_by(effect, root)) {
					return false;
				}
			}
		}

		return true;
	}

	/**
	 * @param {Effect} effect
	 */
	skip_effect(effect) {
		(this.#skipped_branches ??= new Set()).add(effect);
		this.#unskipped_branches?.delete(effect);
	}

	/**
	 * @param {Effect} effect
	 */
	unskip_effect(effect) {
		if (
			this.#skipped_branches?.delete(effect) ||
			(!this.#unskipped_branches?.has(effect) &&
				((effect.f & EFFECT_OFFSCREEN) !== 0 ||
					(async_mode_flag && this.folded.some((batch) => batch.#skipped_branches?.has(effect)))))
		) {
			// This batch adopts a branch that it skipped (whose effects may have been reset, see `reset_branch`),
			// that so far only existed offscreen (possibly for another batch, whose view of the world its
			// effects ran in), or that a batch whose writes are part of its view skips (and so didn't run the
			// effects that its writes affect, or reset them) — re-validate its effects in this batch's view
			this.revalidate_branch(effect);
		}

		(this.#unskipped_branches ??= new Set()).add(effect);
	}

	/**
	 * Sync mode only (remove once non-async mode is removed)
	 */
	get has_skipped_branches() {
		return this.#skipped_branches !== null && this.#skipped_branches.size > 0;
	}

	/**
	 * Like `unskip_effect`, for a branch that was just created offscreen while this batch is processed.
	 * Its effects ran in this batch's view of the world when they were created, so there's nothing to re-validate
	 * TODO can we skip revalidation in `unskip_effect` in more cases, by detecting whether things changed
	 * inside a branch while it was skipped?
	 * @param {Effect} effect
	 */
	unskip_new_effect(effect) {
		(this.#unskipped_branches ??= new Set()).add(effect);
	}

	/**
	 * @param {Effect} effect
	 */
	revalidate_branch(effect) {
		for (var e = effect.first; e !== null; e = e.next) {
			var flags = e.f;

			// (branches nested inside that exist offscreen for other batches only are not adopted)
			if ((flags & (DESTROYED | INERT)) === 0 && !this.#skips(e)) {
				if ((flags & (BRANCH_EFFECT | ROOT_EFFECT | EAGER_EFFECT)) === 0 && e.fn !== null) {
					this.schedule(e, MAYBE_DIRTY);
				}

				this.revalidate_branch(e);
			}
		}
	}

	/**
	 * Convert the effects that were scheduled in this batch into the root effects
	 * that need to be traversed, stamping the path to each effect with `version`
	 * (in `wv` on ancestor branches/roots) so that the traversal can find them.
	 * Because stamps are scoped to a single traversal pass, skipped, detached,
	 * inert, or erroring branches can never leak markers to later passes.
	 * @param {number} version
	 * @returns {Effect[]}
	 */
	#resolve(version) {
		/** @type {Effect[]} */
		var roots = [];

		for (const effect of this.#scheduled) {
			// skip effects that are destroyed, inert, or that already ran (e.g. because
			// they were reached by the traversal that preceded a drain iteration,
			// or because they were scheduled twice)
			if ((effect.f & (DESTROYED | INERT)) !== 0 || (effect.f & (DIRTY | MAYBE_DIRTY)) === 0) {
				continue;
			}

			var e = effect;
			var covered = false;

			while (e.parent !== null) {
				e = e.parent;
				var flags = e.f;

				if ((flags & (ROOT_EFFECT | BRANCH_EFFECT)) !== 0) {
					if (e.wv === version) {
						// the path to the root was already marked, meaning the
						// root was already collected — nothing left to do
						covered = true;
						break;
					}

					e.wv = version;
				}
			}

			if (!covered) {
				roots.push(e);
			}
		}

		this.#scheduled = [];

		return roots;
	}

	#process() {
		// Processing a batch frequently hands over to another batch (the next one, an earlier one it
		// merged into, etc). Do that iteratively rather than recursively, so that the call stack doesn't
		// grow with each hand-over — deep stacks make DEV stack capture (see `get_stack`) quadratic
		/** @type {Batch | null} */
		var batch = this;

		while (batch !== null) {
			batch = batch.#process_step();
		}
	}

	/**
	 * Processes this batch and returns the batch that needs to be processed next, if any
	 * @returns {Batch | null}
	 */
	#process_step() {
		current_batch = processing_batch = this;

		if (this.#pending !== null && this.#decremented.length > 0) {
			for (const effect of this.#decremented) {
				var count = this.#pending.get(effect) ?? 0;

				if (count <= 1) {
					this.#pending.delete(effect);
				} else {
					this.#pending.set(effect, count - 1);
				}
			}

			this.#decremented.length = 0;
		}

		// A different batch view may apply, even when processing continues within the same flush.
		teardown_context?.derived_cache?.clear();

		if (async_mode_flag && this.started && last_processed !== this.id) {
			var sources = this.#revalidate_sources ?? this.current;

			if (sources.size > 0) {
				// Since this batch last ran, reactions may have come to depend on its writes without it
				// knowing (e.g. effects created by other batches), or have run in the view of other batches.
				// Re-validate them in this batch's view — this only re-runs those that are out of date
				this.#revalidate(sources.keys());
			}
		}

		this.started = true;
		last_processed = this.id;

		// Deferred block/async effects are rescheduled even if the batch still has pending work, because
		// traversing the tree could make an if block that contains the last blocking pending effect falsy,
		// causing the batch to no longer be deferred. Post-commit effects stay in `#deferred_effects` until
		// the batch is actually ready to commit.
		if (this.#unprocessed !== null) {
			for (const [e, status] of this.#unprocessed) this.#add(e, status);
			this.#unprocessed.clear();
		}

		this.activate();

		/** @type {Effect[]} */
		var effects = (collected_effects = []);

		/** @type {Effect[]} */
		var render_effects = [];

		/**
		 * @type {Effect[]}
		 * @deprecated when we get rid of legacy mode and stores, we can get rid of this
		 */
		var updates = (legacy_updates = []);

		var first_version = traversal_version + 1;

		/** @type {boolean} */
		var is_deferred;
		/** @type {Batch | null} */
		var earlier_batch = null;

		// Effects can be scheduled during traversal (e.g. because a parent each/await/etc
		// block updated an internal source, or because an effect invalidated itself)
		// hence we loop until there are no more scheduled effects.
		while (true) {
			while (this.#scheduled.length > 0) {
				if (flush_count++ > 1000) {
					this.#unlink();
					infinite_loop_guard(); // TODO try to reset the tree here?
				}

				var version = ++traversal_version;
				var roots = this.#resolve(version);

				active_roots_stack.push(roots);
				active_version_stack.push(version);

				try {
					for (let i = 0; i < roots.length; i++) {
						var root = roots[i];

						if ((root.f & DESTROYED) !== 0) continue;

						this.#traverse(root, effects, render_effects, version);
					}
				} catch (e) {
					const deferred = this.#is_deferred();

					if (deferred) {
						// Preserve collected and scheduled effects before resetting the roots clears their status.
						this.#defer_effects(render_effects);
						this.#defer_effects(effects);
						this.#defer_effects(this.#scheduled);
						this.#defer_effects(updates);
					} else {
						for (const effect of this.#scheduled) {
							set_signal_status(effect, 0);
						}

						for (const effect of updates) {
							set_signal_status(effect, 0);
						}
					}
					this.#scheduled = [];

					for (const root of roots) {
						reset_branch(root, 0);
					}
					// If there's no async work left, this branch is now dead and needs
					// to be discarded to not become a zombie that is never cleaned up.
					// See https://github.com/sveltejs/svelte/issues/18221#issuecomment-4497918414
					// for a (non-minimal) reproduction that demonstrates a case where this is necessary
					// to not get follow-up false-positives via "batch has scheduled roots" invariant errors.
					if (!deferred) this.discard();
					throw e;
				} finally {
					active_roots_stack.pop();
					active_version_stack.pop();
				}

				if (this.#scheduled.length > 0) {
					// A later traversal may discover effects before ones we already collected.
					// Recollect them together so they are flushed in tree order, rather than
					// appending earlier effects after their later siblings.
					for (const effect of render_effects) this.#scheduled.push(effect);
					for (const effect of effects) this.#scheduled.push(effect);
					render_effects.length = 0;
					effects.length = 0;
				}
			}

			if (
				!async_mode_flag ||
				!this.linked ||
				(this.merge_requests !== null && this.merge_requests.size > 0)
			) {
				is_deferred = async_mode_flag && this.#is_deferred();
				break;
			}

			is_deferred = this.#is_deferred();
			if (is_deferred) break;

			earlier_batch = this.#find_earlier_batch();
			if (earlier_batch !== null) break;

			if (this.#deferred_effects === null || this.#deferred_effects.size === 0) break;

			// The batch is ready to commit: collect deferred post-commit effects in tree order.
			for (const effect of render_effects) this.#scheduled.push(effect);
			for (const effect of effects) this.#scheduled.push(effect);
			render_effects.length = 0;
			effects.length = 0;

			for (const [e, status] of this.#deferred_effects) this.#add(e, status);
			this.#deferred_effects.clear();
		}

		// any writes should take effect in a subsequent batch
		current_batch = null;

		if (updates.length > 0) {
			var batch = Batch.ensure();
			for (const e of updates) {
				// these were marked during traversal already (see `mark_reactions`), unless they ran since
				if ((e.f & (DIRTY | MAYBE_DIRTY)) !== 0) batch.schedule(e, MAYBE_DIRTY);
			}
		}

		collected_effects = null;
		legacy_updates = null;

		if (this.merge_requests !== null && this.merge_requests.size > 0) {
			const sorted = Array.from(this.merge_requests, merge_target)
				.filter((batch) => batch !== this && batch.linked && !batch.is_fork)
				.sort((a, b) => a.id - b.id);
			this.merge_requests.clear();

			if (sorted.length > 0) {
				this.#defer_effects(render_effects);
				this.#defer_effects(effects);

				/** @type {Batch} */
				var target = this;
				var i = sorted.length;

				while (i--) {
					var earlier = sorted[i];
					if (earlier === target) continue;
					earlier.#merge(target);
					target = earlier;
				}

				// Revalidate once all the writes and pending work belong to the same batch.
				return target;
			}
		}

		// if the batch has outstanding pending work, stash effects and bail
		if (async_mode_flag && is_deferred) {
			this.#defer_effects(render_effects);
			this.#defer_effects(effects);

			if (this.#skipped_branches !== null) {
				for (const e of this.#skipped_branches) {
					reset_branch(e, first_version);
				}
			}

			if (updates.length > 0) {
				return /** @type {Batch} */ (/** @type {unknown} */ (current_batch));
			}

			return null;
		}

		earlier_batch ??= this.#find_earlier_batch();

		if (earlier_batch) {
			// If this batch collected deferred effects during traversal, they still need
			// to run after being merged into the earlier batch.
			this.#defer_effects(render_effects);
			this.#defer_effects(effects);
			earlier_batch.#merge(this);

			return earlier_batch;
		}

		// Check before commit callbacks resume branches: their pending boundaries must be
		// traversed in the next batch before their deferred user effects can run.
		if (async_mode_flag && pending_boundaries.size > 0) {
			for (const boundary of pending_boundaries) {
				if (boundary.is_ready(this)) {
					boundary.reveal();
					boundary.queue_effects(effects);
				}
			}
		}

		// The results of this batch are about to become the real-world state
		this.#release_records(true);

		// append/remove/resume branches
		this.#run_callbacks(this.#commit_callbacks);

		var was_flushing_effects = is_flushing_effects;
		var previous_captured_writes = captured_writes;

		try {
			is_flushing_effects = true;
			var earlier_writes = flush_queued_effects(render_effects);

			// the content has been updated, and user effects are about to see it
			if (custom_renderers_flag && before_effects !== null) {
				before_effects();
			}

			flush_queued_effects(effects, earlier_writes);
		} finally {
			is_flushing_effects = was_flushing_effects;
			captured_writes = previous_captured_writes;
		}

		this.#deferred?.resolve();

		var next_batch = /** @type {Batch | null} */ (/** @type {unknown} */ (current_batch));

		if (!this.#pending?.size && (this.#scheduled.length === 0 || next_batch !== null)) {
			this.#unlink();
		}

		// Order matters here - we need to commit and THEN continue flushing new batches, not the other way around,
		// else we could start flushing a new batch and then, if it has pending work, rebase it right afterwards, which is wrong.
		// In sync mode flushSync can cause #commit to wrongfully think that there needs to be a rebase, so we only do it in async mode
		// TODO fix the underlying cause, otherwise this will likely regress when non-async mode is removed
		if (async_mode_flag) {
			this.commit_writes();
		}

		if (next_batch !== null) {
			// The next batch holds the writes made while this one committed, which cause the teardowns that run
			// when it's processed. So teardowns now revert those, and no longer this batch's: of the reverted
			// values, keep those that are the next batch's values from before its writes. (Writes made in teardowns
			// aren't among them, see `teardown_write`, so they stay visible)
			if (teardown_context !== null) {
				for (const [source, snapshot] of teardown_context.reverted_values) {
					if (next_batch.previous.get(source)?.wv !== snapshot.wv) {
						teardown_context.reverted_values.delete(source);
					}
				}
			}
		}

		return next_batch;
	}

	/**
	 * Schedule the reactions that (transitively) depend on `sources` for re-validation in this batch.
	 * They are marked MAYBE_DIRTY, which means that they are only re-run if the exact versions
	 * of their dependencies differ from the ones they last saw (in this batch's view of the world)
	 * @param {Iterable<Source>} sources
	 */
	#revalidate(sources) {
		if (!async_mode_flag) return;

		// deriveds added during iteration are visited too, so this doubles as a worklist
		/** @type {Set<Value>} */
		var values = new Set(sources);

		/** @type {Set<Effect>} */
		var effects = new Set();

		/**
		 * Memoized `is_skipped` results for this pass so deep effect trees don't re-walk
		 * shared ancestor chains for every descendant effect.
		 * @type {Map<Effect, boolean> | null}
		 */
		var skipped = null;

		/** @type {Effect[]} */
		var path = [];

		var defer_post_commit =
			processing_batch === this &&
			(this.is_fork || (this.#pending !== null && this.#pending.size > 0));

		for (const value of values) {
			var reactions = value.reactions;
			if (reactions === null) continue;

			for (const reaction of reactions) {
				var flags = reaction.f;

				if ((flags & DERIVED) !== 0) {
					if ((flags & (DIRTY | MAYBE_DIRTY)) === 0) set_signal_status(reaction, MAYBE_DIRTY);
					values.add(/** @type {Derived} */ (reaction));
					continue;
				}

				var effect = /** @type {Effect} */ (reaction);
				if (effects.has(effect)) continue;
				effects.add(effect);

				if ((flags & (EAGER_EFFECT | INERT | DESTROYED)) !== 0) continue;

				skipped ??= new Map();
				var is_effect_skipped = false;
				path.length = 0;

				for (var e = /** @type {Effect | null} */ (effect); e !== null; e = e.parent) {
					var cached = skipped.get(e);
					if (cached !== undefined) {
						is_effect_skipped = cached;
						break;
					}

					path.push(e);

					if (this.#skips(e)) {
						is_effect_skipped = true;
						break;
					}
				}

				for (var i = 0; i < path.length; i++) {
					skipped.set(path[i], is_effect_skipped);
				}

				// branches that this batch skips don't exist in its view of the world
				if (!is_effect_skipped) {
					if (defer_post_commit && (flags & (BLOCK_EFFECT | ASYNC)) === 0) {
						this.#add_deferred_effect(effect, MAYBE_DIRTY);
					} else {
						this.schedule(effect, MAYBE_DIRTY);
					}
				}
			}
		}
	}

	/**
	 * Traverse the effect tree, executing effects or stashing
	 * them for later execution as appropriate
	 * @param {Effect} root
	 * @param {Effect[]} effects
	 * @param {Effect[]} render_effects
	 * @param {number} version
	 */
	#traverse(root, effects, render_effects, version) {
		// Decrement to `version - 1` rather than `0` so an inner re-entrant traversal
		// (`v2 > v1`) consumes its own root stamp without erasing an enclosing pass's `v1`.
		// TODO once non-async mode is removed and `flushSync` is a no-op during traversal,
		// this (and the nested `ROOT_EFFECT` assignment below) can be simplified to `0`.
		root.wv = version - 1;

		var effect = root.first;

		while (effect !== null) {
			var flags = effect.f;
			var is_branch = (flags & (BRANCH_EFFECT | ROOT_EFFECT)) !== 0;
			// Use `<` rather than `!==` so a nested re-entrant traversal stamping a shared
			// ancestor branch with `v2 > v1` does not hide pending `v1` descendants from the outer pass.
			// TODO once non-async mode is removed and `flushSync` is a no-op during traversal,
			// this can be simplified to `effect.wv !== version`.
			var is_skippable_branch = is_branch && effect.wv < version;

			// (eager effects run in the real world, see `flush_eager_effects`, not in the view of the batch)
			var skip =
				is_skippable_branch || (flags & (INERT | EAGER_EFFECT)) !== 0 || this.#skips(effect);

			if (!skip && effect.fn !== null) {
				if (is_branch) {
					if ((flags & ROOT_EFFECT) !== 0) {
						effect.wv = version - 1;
					}
				} else if ((flags & EFFECT) !== 0) {
					effects.push(effect);
				} else if (
					(async_mode_flag && (flags & (BLOCK_EFFECT | ASYNC)) === 0) ||
					(flags & EFFECT_POST_COMMIT) !== 0
				) {
					// Action updates must observe committed markup even in synchronous mode.
					render_effects.push(effect);
				} else if (is_dirty(effect)) {
					update_effect(effect);
				}

				var child = effect.first;

				if (child !== null) {
					effect = child;
					continue;
				}
			}

			while (effect !== null) {
				var next = effect.next;

				if (next !== null) {
					effect = next;
					break;
				}

				effect = effect.parent;
			}
		}
	}

	#find_earlier_batch() {
		for (var batch = this.prev; batch !== null; batch = batch.prev) {
			if (!batch.is_fork && this.#intersects(batch)) return batch;
		}

		return null;
	}

	/** @param {Batch} batch */
	#intersects(batch) {
		if (this.#shared === null || batch.#shared === null) return false;

		var a = this.#shared.size <= batch.#shared.size ? this.#shared : batch.#shared;
		var b = a === this.#shared ? batch.current : this.current;

		for (const source of a) {
			if (b.has(source)) return true;
		}

		return false;
	}

	/**
	 * Take over the writes of a later batch that depends on this one, because it finished first
	 * or aborted one of this batch's runs.
	 * Values it produced (async results, deriveds) remain valid; block effects select their
	 * branches again for this batch, if needed (their selections are keyed by batch)
	 * @param {Batch} batch
	 */
	#merge(batch) {
		if (DEV) {
			invariant(batch.#scheduled.length === 0, 'Batch has scheduled effects');
		}

		if (batch.merge_requests !== null) {
			for (const target of batch.merge_requests) (this.merge_requests ??= new Set()).add(target);
			batch.merge_requests.clear();
		}

		for (const [source, entry] of batch.current) {
			if (!this.previous.has(source)) {
				const previous = batch.previous.get(source);
				if (previous) this.previous.set(source, previous);
			}

			this.current.set(source, entry);

			if (this.#overrides !== null && this.#overrides.has(source)) {
				if (this.is_fork || (source.f & DERIVED) !== 0 || source.wv !== entry.wv) {
					this.#overrides.set(source, entry);
				} else {
					this.#overrides.delete(source);
				}
			}
		}

		if (batch.#overrides !== null) {
			this.#overrides ??= new Map();
			for (const [source, entry] of batch.#overrides) {
				this.#overrides.set(source, entry);
			}
		}

		if (batch.#shared !== null) {
			this.#shared ??= new Set();
			for (const source of batch.#shared) {
				this.#shared.add(source);
			}
		}

		if (async_mode_flag) {
			if (this.#revalidate_sources !== null) {
				var merged_sources = batch.#revalidate_sources ?? batch.current;
				for (const source of merged_sources.keys()) {
					this.#revalidate_sources.add(source);
				}
			} else if (batch.#revalidate_sources !== null) {
				// Preserve promoted deriveds from the merged batch while keeping all merged writes.
				this.#revalidate_sources = new Set(this.current.keys());
				for (const source of batch.#revalidate_sources) {
					this.#revalidate_sources.add(source);
				}
			}

			// Block selections from the merged batch are keyed by that batch, so promote its
			// first-value async signals so they are re-validated in this batch.
			if (batch.#first_async !== null) {
				if (this.#revalidate_sources !== null) {
					for (var i = 0; i < batch.#first_async.length; i++) {
						this.#revalidate_sources.add(batch.#first_async[i]);
					}
				}
				batch.#clear_first_async();
			}
		}

		if (async_mode_flag && batch.async_deriveds !== null) {
			this.async_deriveds ??= new Map();

			for (const [effect, deferred] of batch.async_deriveds) {
				const d = this.async_deriveds.get(effect);
				if (d && d !== deferred) deferred.promise.then(d.resolve, d.reject);
				// The incoming run can still be pending. A subsequent replacement must reach
				// this deferred too, not just the older waiters to which it forwards its result.
				this.async_deriveds.set(effect, deferred);
			}
		}

		for (const [reaction, record] of batch.records ?? []) {
			if ((reaction.f & BLOCK_EFFECT) === 0) {
				var replaced = this.records?.get(reaction);
				(this.records ??= new Map()).set(reaction, record);

				// the run moves to this batch
				batch.records?.delete(reaction);

				// (once it's replaced, as both batches may hold the same record, see `keep_global_run`)
				abort_record(reaction, replaced);
			}
		}

		// Clear them or else those that are still pending might get rejected on discard (after merged-into batch is done).
		// This can happen when batch Y merged into X and Y has a pending boundary and therefore still-pending async deriveds inside.
		if (async_mode_flag) batch.async_deriveds?.clear();

		// That pending work is this batch's from now on: it decrements this batch's counts (see `increment_pending`),
		// so this batch stays linked until the work is done, and receives the effects that a boundary defers until then
		if (async_mode_flag && batch.#pending !== null) {
			this.#pending ??= new Map();

			for (const [effect, count] of batch.#pending) {
				this.#pending.set(effect, (this.#pending.get(effect) ?? 0) + count);
			}

			batch.#pending.clear();
		}

		if (batch.#decremented.length > 0) {
			for (const effect of batch.#decremented) {
				this.#decremented.push(effect);
			}

			batch.#decremented.length = 0;
		}

		if (batch.#unprocessed !== null) {
			for (const [effect, status] of batch.#unprocessed) {
				this.#add_dirty_effect(effect, status);
			}

			batch.#unprocessed.clear();
		}

		if (batch.#deferred_effects !== null) {
			for (const [effect, status] of batch.#deferred_effects) {
				this.#add_deferred_effect(effect, status);
			}

			batch.#deferred_effects.clear();
		}

		// What the merged batch did on its own (e.g. branches it selected) is obsolete once this batch is
		// done — whether it commits or is discarded (e.g. because of an error)
		const discard = () => batch.discard();
		this.oncommit(discard);
		this.ondiscard(discard);
		batch.merged = this;
		batch.#unlink();
	}

	/**
	 * Note that `effect` needs to be (re-)validated, without downgrading a DIRTY effect to MAYBE_DIRTY
	 * @param {Effect} effect
	 * @param {number} status DIRTY or MAYBE_DIRTY
	 */
	#add_dirty_effect(effect, status) {
		if (status === DIRTY || this.#unprocessed?.get(effect) !== DIRTY) {
			(this.#unprocessed ??= new Map()).set(effect, status);
		}
	}

	/**
	 * Note that a post-commit `effect` needs to be collected when this batch commits,
	 * without downgrading a DIRTY effect to MAYBE_DIRTY.
	 * @param {Effect} effect
	 * @param {number} status DIRTY or MAYBE_DIRTY
	 */
	#add_deferred_effect(effect, status) {
		if (status === DIRTY || this.#deferred_effects?.get(effect) !== DIRTY) {
			(this.#deferred_effects ??= new Map()).set(effect, status);
		}
	}

	/**
	 * @param {Effect[]} effects
	 */
	#defer_effects(effects) {
		for (var i = 0; i < effects.length; i += 1) {
			var effect = effects[i];
			var status = effect.f & (DIRTY | MAYBE_DIRTY);

			if (status !== 0) {
				var next_status = effect.dv === null ? MAYBE_DIRTY : status;

				if (async_mode_flag && (effect.f & (BLOCK_EFFECT | ASYNC)) === 0) {
					this.#add_deferred_effect(effect, next_status);
				} else {
					this.#add_dirty_effect(effect, next_status);
				}

				// mark as clean so they get scheduled if they depend on pending async state
				set_signal_status(effect, 0);
			}
		}
	}

	/**
	 * Associate a change to a given source with the current
	 * batch, noting its previous and current values (and versions).
	 * The source itself is only updated if this is its latest value, i.e. unless this
	 * is a fork (whose writes only exist in its own view of the world) or a later batch
	 * already wrote to it (e.g. because an async expression resolved in an earlier batch).
	 * @param {Value} source
	 * @param {any} value
	 * @param {boolean} same whether the value equals the real one (it can, if this batch sees another one, see
	 * `internal_set`) — in which case the source isn't updated, and the value gets the same version
	 * @param {boolean} [error] whether the value is an error (thrown when read, see `runtime.js#get`)
	 * @param {Effect[] | null} [updated_during_traversal]
	 */
	capture(source, value, same, error = false, updated_during_traversal = null) {
		var previous = this.previous.get(source);
		var later = later_writer(this, source);

		if (previous === undefined) {
			// the value before this batch's change is the one before the later batch's change, if any
			previous = later?.previous.get(source);

			// (A first value has no value from before it, see `previous`. If the later batch's write is the first value,
			// the value before this batch's write is taken to be that one: in the views of other batches and in
			// teardowns, undoing this write then gives the real value, just like not undoing it would. For plain
			// sources — state proxy keys — `UNINITIALIZED` represents an absent key, which is a valid previous state)
			if (
				previous === undefined &&
				(source.v !== UNINITIALIZED || (source.f & (DERIVED | ASYNC)) === 0)
			) {
				previous = {
					v: source.v,
					wv: source.wv,
					e: (source.f & ERROR_VALUE) !== 0,
					assigned: (source.f & ASSIGNED) !== 0
				};
			}

			if (previous !== undefined) this.previous.set(source, previous);
		}

		if (is_destroying_effect) {
			teardown_write(source);
		} else if (previous !== undefined) {
			teardown_context?.reverted_values.set(source, previous);
			teardown_context?.derived_cache?.clear();
		}

		/** @type {BatchValue} */
		var entry = {
			v: value,
			wv: same ? source.wv : increment_write_version(),
			e: error,
			// a write to a derived is an assignment
			assigned: (source.f & DERIVED) !== 0,
			async: (source.f & ASYNC) !== 0
		};

		this.current.set(source, entry);

		var shared = false;
		if (this.prev !== null || this.next !== null) {
			for (var other = first_batch; other !== null; other = other.next) {
				if (other === this) continue;

				var other_entry = other.current.get(source);
				if (other_entry !== undefined) {
					shared = true;
					(this.#shared ??= new Set()).add(source);
					(other.#shared ??= new Set()).add(source);

					if (!this.is_fork && !same && later === null) {
						(other.#overrides ??= new Map()).set(source, other_entry);
					}
				}
			}
		}

		if (this.is_fork || (source.f & DERIVED) !== 0 || later !== null) {
			(this.#overrides ??= new Map()).set(source, entry);
		} else {
			this.#overrides?.delete(source);
		}

		if (async_mode_flag) {
			if (first_async_owners !== null && first_async_owners.size > 0) {
				var prev_owner = first_async_owners.get(source);
				if (prev_owner !== undefined) {
					prev_owner.promote_first_async(source);
				}
			}

			if (
				!this.is_fork &&
				!same &&
				later === null &&
				previous === undefined &&
				!shared &&
				(source.f & ASYNC) !== 0
			) {
				if (this.#revalidate_sources === null) {
					this.#revalidate_sources = new Set(this.current.keys());
					this.#revalidate_sources.delete(source);
				}

				this.track_first_async(source);
			} else if (this.#revalidate_sources !== null) {
				this.#revalidate_sources.add(source);
			}
		}

		if (is_flushing_effects) {
			(captured_writes ??= new Set()).add(source);
		}

		// The active view of the world sees writes made while it's active, even if they don't belong to the batch whose
		// view it is — e.g. those of effects that run while a batch commits, which go to a new batch. (Async results
		// are only captured while no view is active, see `async_derived`)
		batch_values?.set(source, entry);

		// (a write of the real value doesn't allocate a version, but it can still change what the active view holds)
		if (same) invalidate_derived_checks();

		// an assignment replaces the value of a derived that the active view of the world holds
		view_cache?.delete(/** @type {Derived} */ (source));

		// in order, this batch's change comes before that of the later batch, which replaces it (this happens when a
		// result arrives in a batch that committed while it was pending, see `#move_to_front`)
		if (!this.is_fork && later !== null) later.previous.set(source, entry);

		if (!this.is_fork && !same && later === null) {
			apply(source, entry);
		}

		// A value that equals the real one, with the same version, changes nothing that reactions
		// could read outside this batch's view — which is revalidated when the batch is processed
		if (!same) {
			seen = null;
			count_deps = 0;
			this.mark(source, DIRTY, updated_during_traversal);
			seen = null;

			// Only $inspect flushes synchronously, to preserve the stack trace.
			// $state.eager waits until the next microtask (see `eager_flush`).
			if (DEV && eager_effects_used && eager_effects.size > 0 && eager_effects_deferred === 0) {
				flush_eager_effects();
			}
		}
	}

	deactivate() {
		current_batch = processing_batch = view_batch = null;

		// Keep these assignments guarded so the async value view is statically null in sync-only bundles
		if (async_mode_flag) batch_values = view_cache = null;
	}

	flush() {
		// flushes can be nested, e.g. if an effect calls `flushSync`
		var context = push_teardown_context(this.previous);

		try {
			this.#process();

			// (the size check avoids allocating an iterator in the common case)
			if (async_mode_flag && rebases.size > 0) {
				for (const batch of rebases) {
					rebases.delete(batch);

					// the batch is processed again anyway if a flush is queued
					if (batch.linked && !batch.#decrement_queued) {
						batch.#process();
					}
				}
			}
		} finally {
			flush_count = 0;
			last_scheduled_effect = null;
			collected_effects = null;
			legacy_updates = null;

			teardown_context = context.parent;
			this.deactivate();

			if (DEV) {
				for (const source of source_stacks) {
					source.updated = null;
				}

				source_stacks.clear();
			}
		}
	}

	discard() {
		this.#run_callbacks(this.#discard_callbacks);

		if (async_mode_flag && this.async_deriveds !== null) {
			for (const deferred of this.async_deriveds.values()) {
				deferred.reject(OBSOLETE);
			}
		}

		this.#unlink();
		this.#deferred?.resolve();
	}

	#commit() {
		if (!async_mode_flag) return;

		// If there are other pending batches, they now need to be 'rebased' —
		// in other words, their view of the world now includes the newly committed
		// state (unless the batch in question has a more recent value for a given source),
		// so everything that depends on it needs to be re-validated in their view
		for (let batch = first_batch; batch !== null; batch = batch.next) {
			if (batch === this) continue;

			var is_earlier = batch.id < this.id;

			/** @type {Source[]} */
			var sources = [];

			for (const [source, entry] of this.current) {
				var own = batch.current.get(source);

				if (own !== undefined) {
					if (is_earlier && entry.v !== own.v && !own.async) {
						// bring the value up to date
						batch.current.set(source, entry);
						batch.#revalidate_sources?.add(source);

						if (batch.is_fork || (source.f & DERIVED) !== 0 || source.wv !== entry.wv) {
							(batch.#overrides ??= new Map()).set(source, entry);
						} else {
							batch.#overrides?.delete(source);
						}
					} else {
						// same value, later batch has more recent value, or the batch's own result
						// of an async expression — no need to re-run these effects
						continue;
					}
				}

				sources.push(source);
			}

			// If not started yet or no sources to update (which is e.g. possible for the very first batch) then bail
			if (!batch.started || batch.current.size === 0) continue;

			var obsolete = true;

			for (const source of batch.current.keys()) {
				if (!this.current.has(source)) {
					obsolete = false;
					break;
				}
			}

			if (obsolete && is_earlier) {
				// this batch is now obsolete and can be discarded
				batch.discard();
			} else if (sources.length > 0) {
				if (DEV) {
					invariant(batch.#scheduled.length === 0, 'Batch has scheduled effects');
				}

				// Everything that depends on the committed values needs to be re-validated in the
				// batch's view. The batch is processed again once the current flush is done (which
				// also re-validates what depends on its own writes, as the committed batch may have
				// created reactions that read them), so that block effects select their branches
				// and async work restarts in the new view right away
				batch.#revalidate(sources);
				rebases.add(batch);
			}
		}

		// The writes are part of the real world now. A batch that is still linked (because of pending work)
		// only has writes again once that work resolves, which it then commits
		this.current.clear();
		this.previous.clear();
		this.#overrides?.clear();
		this.#shared?.clear();
		this.#revalidate_sources = null;
		this.#clear_first_async();
	}

	/**
	 * Make this batch's writes the real world, part of every other batch's view (see `#commit`).
	 * If it has pending work it stays linked, coming first from now on (see `#move_to_front`)
	 */
	commit_writes() {
		if (!async_mode_flag) return;

		this.#committed = true;
		this.#commit();
		if (this.linked && this.prev !== null) this.#move_to_front();
	}

	/**
	 * @param {Effect} effect
	 */
	increment(effect) {
		if (!async_mode_flag) return;

		this.#pending ??= new Map();
		this.#pending.set(effect, (this.#pending.get(effect) ?? 0) + 1);
	}

	/**
	 * @param {Effect} effect
	 */
	decrement(effect) {
		if (!async_mode_flag) return;

		this.#decremented.push(effect);

		if (this.#decrement_queued) return;
		this.#decrement_queued = true;

		queue_micro_task(() => {
			this.#decrement_queued = false;

			if (this.linked) {
				this.flush();
			}
		});
	}

	/** @param {(batch: Batch) => void} fn */
	oncommit(fn) {
		(this.#commit_callbacks ??= new Map()).set(
			fn,
			eager_block_writes?.size ? eager_block_writes : null
		);
	}

	/** @param {(batch: Batch) => void} fn */
	ondiscard(fn) {
		(this.#discard_callbacks ??= new Map()).set(
			fn,
			eager_block_writes?.size ? eager_block_writes : null
		);
	}

	/**
	 * Runs the commit/discard callbacks.
	 * A callback that was added while block effects re-ran eagerly detaches the branches that such a run
	 * deselected (see `flush_queued_effects`). The teardowns it causes see the writes that applied in the
	 * run's view, like they would have during the run: of the values that the current teardown context
	 * reverts, the writes of the effects that ran before the one whose writes caused the run are restored.
	 * Callbacks run untracked, because a batch can commit while an effect runs (e.g. one that calls `flushSync`)
	 * @param {Map<(batch: Batch) => void, Map<Value, BatchValue> | null> | null} callbacks
	 */
	#run_callbacks(callbacks) {
		if (callbacks === null || callbacks.size === 0) return;

		untrack(() => {
			for (const [fn, writes] of callbacks) {
				if (writes === null) {
					fn(this);
					continue;
				}

				var context = push_teardown_context();

				for (const [source, write] of writes) {
					if (context.reverted_values.has(source)) context.reverted_values.set(source, write);
				}

				try {
					fn(this);
				} finally {
					teardown_context = context.parent;
				}
			}
		});

		callbacks.clear();
	}

	settled() {
		return (this.#deferred ??= deferred()).promise;
	}

	static ensure() {
		if (current_batch === null) {
			const batch = (current_batch = new Batch());

			if (processing_batch === null && !is_flushing_sync) {
				queue_micro_task(() => {
					if (!batch.started) {
						batch.flush();
					}
				});
			}
		}

		return current_batch;
	}

	/**
	 * Make this the current batch, and its view of the world the active one
	 */
	activate() {
		current_batch = this;
		view_batch = this;

		// Async continuations can create or run reactions in another batch's view without
		// processing it. The next flush must re-validate those reactions in its own view.
		if (last_processed !== this.id) last_processed = null;

		if (!async_mode_flag) return;

		this.folded = [];

		if (!this.is_fork && this.prev === null && this.next === null) {
			// this batch's view is the real world
			batch_values = view_cache = null;
			return;
		}

		// if there are multiple batches, we are 'time travelling' —
		// we need to override values with the ones in this batch...
		batch_values = this.#overrides !== null ? new Map(this.#overrides) : new Map();
		view_cache = new Map();

		// ...and undo changes belonging to other batches unless they intersect
		for (let batch = first_batch; batch !== null; batch = batch.next) {
			if (batch === this || batch.is_fork) continue;

			// Since the latter batch merges into the earlier (if it resolves before the earlier one),
			// we treat the earlier values as "already applied". This way we don't need to rerun async
			// effects of the earlier batch in case they are merged.
			// As a result you can think of batch_values as having the latest values of all intersecting
			// batches up until this batch.
			if (batch.id < this.id && batch.#intersects(this)) {
				this.folded.push(batch);
			} else {
				for (const [source, previous] of batch.previous) {
					// (where the views agree on the value, the real one — and its version — applies. Not for an
					// assigned derived: its value before may have been computed in another view, see `get_view`)
					if (
						!batch_values.has(source) &&
						!this.current.has(source) &&
						((source.f & DERIVED) !== 0 || !source.equals(previous.v))
					) {
						batch_values.set(source, previous);
					}
				}
			}
		}
	}

	/**
	 * Run in this batch's view without changing the caller's read context.
	 * The current batch is left intact, just as with `ensure()` — writes and newly
	 * created effects still need to be flushed after returning to the caller.
	 * @template T
	 * @param {() => T} fn
	 * @returns {T}
	 */
	with_view(fn) {
		if (view_batch === this) return fn();

		return in_real_world(() => {
			this.activate();
			return fn();
		});
	}

	/**
	 * The record of `reaction` in this batch's view of the world, i.e. that of this batch
	 * or of the (earlier) batches whose changes it includes, if any
	 * @param {Reaction} reaction
	 * @returns {BatchRecord | undefined}
	 */
	get_record(reaction) {
		var record = this.records?.get(reaction);
		if (!async_mode_flag) return record;

		var i = this.folded.length;

		while (record === undefined && i--) {
			record = this.folded[i].records?.get(reaction);
		}

		return record;
	}

	/**
	 * @param {Value} signal
	 * @param {number} status should be DIRTY or MAYBE_DIRTY
	 * @param {Effect[] | null} [updated_during_traversal]
	 * @returns {void}
	 */
	mark(signal, status, updated_during_traversal = null) {
		var reactions = signal.reactions;
		if (reactions === null) return;

		var runes = is_runes();
		var length = reactions.length;

		count_deps += length;
		// Activate the `seen` Set if we think from the unusually high number of deps that
		// there might be cycles in the graph, to avoid repeated lookups for reactions
		// Example: https://github.com/sveltejs/svelte/issues/16658 has a graph with one source
		// reaching ~10000 distinct deriveds/effects each, resulting in 65 million walks through repeated visits.
		if (count_deps > 100000 && seen === null) seen = new Set();

		if (seen !== null) {
			if (seen.has(signal)) return;
			seen.add(signal);
		}

		for (var i = 0; i < length; i++) {
			var reaction = reactions[i];
			var flags = reaction.f;

			// In legacy mode, skip the current effect to prevent infinite loops
			if (!runes && reaction === active_effect) continue;

			var not_dirty = (flags & DIRTY) === 0;

			if (eager_effects_used && (flags & EAGER_EFFECT) !== 0) {
				if (!this.is_fork) {
					// don't set a DIRTY reaction to MAYBE_DIRTY
					if (not_dirty) {
						set_signal_status(reaction, status);
					}

					var eager = /** @type {Effect} */ (reaction);

					// Only $inspect keeps its function. $state.eager clears `fn` after
					// the initial read because the reader recreates the effect instead.
					if (DEV && eager.fn !== null) {
						eager_effects.add(eager);
					} else {
						// Don't check $state.eager dependencies until the parent has had a
						// chance to remove the branch (e.g. when switching components)
						if (eager_updates.size === 0) queue_micro_task(eager_flush);
						eager_updates.set(eager, this);
					}
				}
			} else if ((flags & DERIVED) !== 0) {
				// don't set a DIRTY reaction to MAYBE_DIRTY
				if (not_dirty) {
					set_signal_status(reaction, status);
				}

				var derived = /** @type {Derived} */ (reaction);

				view_cache?.delete(derived);
				this.mark(derived, MAYBE_DIRTY, updated_during_traversal);
			} else if (not_dirty) {
				var effect = /** @type {Effect} */ (reaction);

				if ((flags & BLOCK_EFFECT) !== 0 && eager_block_effects !== null) {
					// these run right away to find out which branches the rest of the flush must skip
					// (see `flush_queued_effects`); the DOM changes when this batch commits
					set_signal_status(effect, status);
					eager_block_effects.add(effect);
				}

				if (updated_during_traversal !== null) {
					set_signal_status(effect, status);
					updated_during_traversal.push(effect);
				} else {
					// the status is applied when the batch is processed
					this.schedule(effect, status);
				}
			}
		}
	}

	/**
	 * Schedule `effect` to be (re-)validated when this batch is processed.
	 * @param {Effect} effect
	 * @param {number} status DIRTY or MAYBE_DIRTY
	 */
	schedule(effect, status) {
		last_scheduled_effect = effect;

		// 1. Actively processing this batch, or a running reaction invalidating itself
		//    in the next (unstarted) batch — apply status immediately so `update_dependencies`
		//    and `$inspect.trace` observe `DIRTY`.
		if (
			processing_batch === this ||
			(!this.started && !this.is_fork && effect === active_reaction)
		) {
			this.#add(effect, status);
			return;
		}

		// 2. Fast path for the common single-batch sync case: no other batches or active view,
		//    so we can skip the `#unprocessed` Map round-trip.
		if (
			!this.started &&
			!this.is_fork &&
			this.prev === null &&
			this.next === null &&
			view_batch === null
		) {
			this.#add(effect, status);
			return;
		}

		// 3. Outside active traversal, dependency versions decide unless the effect is
		//    currently mid-run (otherwise `update_dependencies` would record the new version).
		if ((effect.f & REACTION_IS_UPDATING) === 0) {
			status = MAYBE_DIRTY;
		}

		// 4. Any started (deferred) batch, fork, or concurrent-batch case: keep private until processed.
		if (
			async_mode_flag &&
			(effect.f & (BLOCK_EFFECT | ASYNC)) === 0 &&
			(this.is_fork || (this.#pending !== null && this.#pending.size > 0))
		) {
			this.#add_deferred_effect(effect, status);
		} else {
			this.#add_dirty_effect(effect, status);
		}
	}

	/**
	 * @param {Effect} effect
	 * @param {number} status
	 */
	#add(effect, status) {
		// don't set a DIRTY effect to MAYBE_DIRTY
		if ((effect.f & DIRTY) === 0) {
			set_signal_status(effect, status);
		}

		this.#scheduled.push(effect);
	}

	/** @param {boolean} commit whether the effects' runs become global state */
	#release_records(commit = false) {
		var records = this.records;
		if (records === null) return;

		// Release ownership before pruning. Merged runs are retained by the receiving batch
		this.records = null;
		for (const [reaction, record] of records) {
			// A derived's record is a run in this batch's view: it is only the real-world value if its
			// dependencies still hold what it read, which is checked where a record is promoted on read
			// (see `update_derived`) and cannot be checked here. So it is dropped rather than promoted,
			// and its edges are left for its next global run to prune (see `prune_edges`). A destroyed
			// reaction has nothing left to update either
			if ((reaction.f & (DERIVED | DESTROYED)) === 0) {
				// Keep a newer committed async run instead of promoting an outdated record.
				// Otherwise, the effect would rerun and restart its async work in every batch.
				var replaced = async_mode_flag
					? (reaction.f & ASYNC) !== 0 && is_outdated(record) && !is_outdated(reaction)
					: false;

				if (commit && !replaced) {
					promote_record(reaction, record);

					// The committed run is now what applies in the view of every batch without a run of the async
					// effect of its own (typically because the batch committed while its run was pending, inside a
					// pending boundary). Their in-flight runs are superseded: their results would overwrite this one
					// TODO feels pretty hacky and indication of an X-Y problem: This only works because !b.records?.has(reaction)
					// means "this would re-use the real world result, i.e. the one we just committed, so we can reject this old run".
					// This can reject runs too early in pending batches. The superseding batch eventually settles them,
					// but async/if blocks inside pending boundaries should be excluded.
					if (async_mode_flag && (reaction.f & ASYNC) !== 0) {
						for (let b = first_batch; b !== null; b = b.next) {
							if (b !== this && !b.records?.has(reaction)) {
								b.async_deriveds?.get(/** @type {Effect} */ (reaction))?.reject(OBSOLETE);
							}
						}
					}
				}

				prune_edges(reaction);
			}

			// abort this run - if it was promoted to global, or another batch holds it, too, this is a noop
			abort_record(reaction, record);
		}
	}

	/**
	 * A batch that committed while work inside a pending boundary was in flight stays linked, so that the results
	 * arrive in it. Its writes are the real world now, part of every other batch's view, so it comes first from now
	 * on: This ensures logic about who sees what values in intersects/merge/etc work correctly.
	 */
	#move_to_front() {
		if (!async_mode_flag) return;

		var prev = /** @type {Batch} */ (this.prev);
		var first = /** @type {Batch} */ (first_batch);

		prev.next = this.next;
		if (this.next === null) last_batch = prev;
		else this.next.prev = prev;

		this.prev = null;
		this.next = first;
		first.prev = first_batch = this;
		this.id = first.id - 1;
	}

	/**
	 * Update override maps when a fork commits a write to the real world.
	 * @param {Value} source
	 */
	apply_fork_write(source) {
		if ((source.f & DERIVED) === 0) {
			this.#overrides?.delete(source);
		}

		for (var other = first_batch; other !== null; other = other.next) {
			if (other === this) continue;
			var other_entry = other.current.get(source);
			if (other_entry !== undefined) {
				(other.#overrides ??= new Map()).set(source, other_entry);
			}
		}
	}

	#unlink() {
		// #merge calls #unlink, discard later on does it again - prevent
		// running it multiple times to not corrupt the linked list
		if (!this.linked) return;

		var prev = this.prev;
		var next = this.next;

		if (prev === null) {
			first_batch = next;
		} else {
			prev.next = next;
		}

		if (next === null) {
			last_batch = prev;
		} else {
			next.prev = prev;
		}

		this.linked = false;
		this.#clear_first_async();
		this.#release_records();
	}
}

// TODO Svelte@6 think about removing the callback argument.
/**
 * Called each time a batch has updated the content, before its user effects run, if set. Custom renderers
 * use this to keep the content of crossings that share a container in the order of their host nodes
 * (see `custom-renderer/containers.js`), so that effects never see them in a stale order
 * @type {(() => void) | null}
 */
let before_effects = null;

/**
 * @param {(() => void) | null} fn
 */
export function set_before_effects(fn) {
	before_effects = fn;
}

/** Whether a synchronous drain would interrupt unfinished runtime work. */
function is_flush_blocked() {
	// A derived read inside an ordinary effect is still a disallowed context.
	var reaction = active_reaction ?? active_effect;

	while (reaction !== null && (reaction.f & ROOT_EFFECT) !== 0) {
		reaction = /** @type {Effect} */ (reaction).parent;
	}

	return (
		reaction !== null ||
		collected_effects !== null ||
		current_runner !== null ||
		current_batch?.is_fork ||
		is_destroying_effect
	);
}

/**
 * Synchronously flush any pending updates.
 * Returns void if no callback is provided, otherwise returns the result of calling the callback.
 * During guarded runtime phases, the callback runs without draining pending work.
 * @template [T=void]
 * @param {(() => T) | undefined} [fn]
 * @returns {T}
 */
export function flushSync(fn) {
	// async mode only to prevent breaking change in sync mode
	if ((DEV || async_mode_flag) && is_flush_blocked()) {
		if (DEV) w.flush_sync_ignored();
		if (async_mode_flag) return /** @type {T} */ (fn?.());
	}

	return flush_sync(fn);
}

/**
 * @template [T=void]
 * @param {(() => T) | undefined} [fn]
 * @returns {T}
 */
function flush_sync(fn) {
	var was_flushing_sync = is_flushing_sync;
	// e.g. flushSync during effect flushing phase - we gotta restore the view_batch afterwards in that case
	var previous_view_batch = view_batch !== current_batch ? view_batch : null;
	is_flushing_sync = true;

	try {
		var result;

		if (fn) {
			flush_sync(); // flush anything pending through the while loop below

			result = fn();
		}

		while (true) {
			flush_tasks();

			if (current_batch === null) {
				return /** @type {T} */ (result);
			}

			current_batch.flush();
		}
	} finally {
		is_flushing_sync = was_flushing_sync;
		view_batch = previous_view_batch;
	}
}

function infinite_loop_guard() {
	if (DEV) {
		var updates = new Map();

		for (const source of /** @type {Batch} */ (current_batch).current.keys()) {
			for (const [stack, update] of source.updated ?? []) {
				var entry = updates.get(stack);

				if (!entry) {
					entry = { error: update.error, count: 0 };
					updates.set(stack, entry);
				}

				entry.count += update.count;
			}
		}

		for (const update of updates.values()) {
			if (update.error) {
				// eslint-disable-next-line no-console
				console.error(update.error);
			}
		}
	}

	try {
		e.effect_update_depth_exceeded();
	} catch (error) {
		if (DEV) {
			// stack contains no useful information, replace it
			define_property(error, 'stack', { value: '' });
		}

		// Best effort: invoke the boundary nearest the most recent
		// effect and hope that it's relevant to the infinite loop
		invoke_error_boundary(error, last_scheduled_effect);
	}
}

var is_flushing_effects = false;

/**
 * Sources captured since the last effect in `flush_queued_effects` finished, including
 * writes by its eager block reruns. Nested flushes use their own collector.
 * @type {Set<Value> | null}
 */
var captured_writes = null;

/** @type {Set<Effect> | null} */
export let eager_block_effects = null;

/**
 * While block effects re-run eagerly (see `flush_queued_effects`), the writes of the effects that ran before the one
 * whose writes caused the re-runs, which apply in their view (possibly none). `null` otherwise. The branches that
 * these runs select/unskip are only appended (and those they skip detached) when the batch with the writes commits
 * (see `should_defer_append`), and the teardowns that this causes see these writes, too (see `#run_callbacks`)
 * @type {Map<Value, BatchValue> | null}
 */
export let eager_block_writes = null;

/**
 * An effect (as opposed to a render effect, which keeps the offscreen content up to date) inside a boundary
 * that is still pending doesn't run when the batch commits. The boundary keeps it until it is revealed,
 * and hands it to the batch that reveals it (see `Boundary#reveal`)
 * TODO I feel like there's probably a less roundabout way to achieve this
 * @param {Effect} effect
 * @returns {boolean} whether the effect was deferred
 */
function defer_if_pending(effect) {
	// A boundary is only pending while its content is new, so an effect that
	// has run before can't be inside one, and we can skip the lookup
	if ((effect.f & (EFFECT | REACTION_RAN)) !== EFFECT) return false;

	for (var boundary = effect.b; boundary !== null; boundary = boundary.parent) {
		if (boundary.is_pending) {
			boundary.defer_effect(effect);
			return true;
		}
	}

	return false;
}

/**
 * `earlier_writes` includes writes from the pre-effect phase. Eager block teardowns
 * revert the running effect's writes, but not these earlier writes.
 * @param {Array<Effect>} effects
 * @param {Map<Value, BatchValue> | null} [earlier_writes]
 * @returns {Map<Value, BatchValue> | null}
 */
function flush_queued_effects(effects, earlier_writes = null) {
	var length = effects.length;
	if (length === 0) return earlier_writes;

	var i = 0;

	while (i < length) {
		var effect = effects[i++];

		if (
			(effect.f & (DESTROYED | INERT)) === 0 &&
			// don't run if already marked for destruction in the next batch
			// (this can happen if an effect writes a value which e.g. makes an if block falsy)
			!current_batch?.is_skipped(effect) &&
			!defer_if_pending(effect) &&
			is_dirty(effect)
		) {
			eager_block_effects = new Set();

			var version = write_version;
			update_effect(effect);

			// Effects with no dependencies or teardown do not get added to the effect tree.
			// Deferred effects (e.g. `$effect(...)`) _are_ added to the tree because we
			// don't know if we need to keep them until they are executed. Doing the check
			// here (rather than in `update_effect`) allows us to skip the work for
			// immediate effects.
			if (
				effect.edges === null &&
				effect.first === null &&
				effect.nodes === null &&
				effect.teardown === null &&
				effect.ac === null
			) {
				// remove this effect from the graph
				unlink_effect(effect);
			}

			// If update_effect() has a flushSync() in it, we may have flushed another flush_queued_effects(),
			// which already handled this logic and did set eager_block_effects to null.
			if (eager_block_effects?.size > 0) {
				// these run because of the writes of the effect, so their teardowns revert those
				var previous_teardown_context = teardown_context;

				// if state was written by an effect before the one that caused the eager
				// block rerun, its writes apply in this view. Deriveds must be evaluated
				// afresh rather than reusing results cached before those writes.
				if (earlier_writes !== null) push_teardown_context(earlier_writes);

				// (a copy, as `earlier_writes` grows while the flush continues)
				var previous_eager_block_writes = eager_block_writes;
				eager_block_writes = new Map(earlier_writes);

				try {
					for (const e of eager_block_effects) {
						// Skip eager effects that have already been unmounted, or that are inside a
						// branch that an earlier eager run (e.g. of an ancestor block) skips
						if ((e.f & (DESTROYED | INERT)) !== 0 || current_batch?.is_skipped(e)) continue;

						// Run effects in order from ancestor to descendant, else we could run into nullpointers
						/** @type {Effect[]} */
						const ordered_effects = [e];
						let ancestor = e.parent;
						while (ancestor !== null) {
							if (eager_block_effects.has(ancestor)) {
								eager_block_effects.delete(ancestor);
								ordered_effects.push(ancestor);
							}
							ancestor = ancestor.parent;
						}

						for (let j = ordered_effects.length - 1; j >= 0; j--) {
							const e = ordered_effects[j];
							// a block run may have skipped/destroyed the branch that a later one is in
							if ((e.f & (DESTROYED | INERT)) !== 0 || current_batch?.is_skipped(e)) continue;
							update_effect(e);
						}
					}
				} finally {
					eager_block_writes = previous_eager_block_writes;
					eager_block_effects?.clear();
					teardown_context = previous_teardown_context;
				}
			}

			// Only visit sources captured by this effect or its eager block reruns.
			// A nested flush may have drained their batch, so use the current entry.
			if (write_version !== version && current_batch !== null && captured_writes !== null) {
				for (const value of captured_writes) {
					var write = current_batch.current.get(value);
					if (write !== undefined && write.wv > version) {
						(earlier_writes ??= new Map()).set(value, write);
					}
				}
			}
		}

		captured_writes?.clear();
	}

	eager_block_effects = null;
	return earlier_writes;
}

/**
 * The next batch after `batch` that wrote `source`, if any. Its write comes after one of `batch` in order, so
 * that one isn't the real-world value. Forks are skipped: their writes only exist in their own view of the world
 * @param {Batch} batch
 * @param {Value} source
 */
function later_writer(batch, source) {
	var later = batch.next;

	while (later !== null && (later.is_fork || !later.current.has(source))) {
		later = later.next;
	}

	return later;
}

/**
 * Make a write the real-world value of `source`. A write to a derived is an assignment, whose
 * value holds until one of the derived's dependencies is written after it (see `changed_since`)
 * @param {Value} source
 * @param {BatchValue} entry
 */
function apply(source, entry) {
	// Fork commits apply existing versions, rather than allocating new ones.
	invalidate_derived_checks();
	source.v = entry.v;
	source.wv = entry.wv;
	source.f = entry.e ? source.f | ERROR_VALUE : source.f & ~ERROR_VALUE;

	if ((source.f & DERIVED) !== 0) {
		source.f |= ASSIGNED;
		update_derived_status(/** @type {Derived} */ (source));
	}
}

/** @type {Map<Effect, Batch>} */
let eager_updates = new Map();

// While trying the latest values, allow a derived error to reach the eager
// reader instead of destroying the subtree via its error boundary.
export let speculating = false;

/** @type {Reaction | null} The reader retrying an eager expression in its own view. */
export let eager_fallback = null;

/**
 * @template T
 * @param {() => T} fn
 * @returns {T | typeof UNINITIALIZED}
 */
function speculate(fn) {
	var previous = speculating;
	speculating = true;
	try {
		return fn();
	} catch {
		return UNINITIALIZED;
	} finally {
		speculating = previous;
	}
}

function eager_flush() {
	flushSync(() => {
		// Take this snapshot before incrementing any versions creates a new batch.
		const pending = async_mode_flag && first_batch !== null;
		const updates = eager_updates;
		eager_updates = new Map();

		for (const [effect, origin] of updates) {
			const version = /** @type {Source<number>} */ (version_map.get(effect));
			if ((effect.f & DESTROYED) !== 0) {
				// A committed rerun has already read the latest value. A pending
				// batch may have recreated the reader only in its own view.
				if (async_mode_flag) {
					const batch = merge_target(origin);
					if (batch.linked && batch.current.size > 0) increment(version);
				}
				continue;
			}

			if ((effect.f & (INERT | DIRTY)) === 0) {
				// reset_branch may have cleared the flag while the reader is still onscreen.
				if ((effect.f & MAYBE_DIRTY) === 0) set_signal_status(effect, MAYBE_DIRTY);

				// Checking a derived can throw. Only skip the reader if we know
				// its dependencies haven't changed — otherwise let it retry.
				const dirty = pending ? speculate(() => is_dirty(effect)) : is_dirty(effect);
				if (dirty === false) continue;
			}

			increment(version);
		}
	});
}

// A reaction and the eager effects it creates share a version across reruns.
/** @type {WeakMap<Reaction, Source<number>>} */
var version_map = new WeakMap();

/**
 * Whether we are currently evaluating a `$state.eager(...)` expression
 */
export var is_eager = false;

/**
 * Implementation of `$state.eager(fn())`
 * @template T
 * @param {() => T} fn
 * @returns {T}
 */
export function eager(fn) {
	var speculative = async_mode_flag && batch_values !== null;

	if (active_reaction === null) {
		// Component initializers render in the batch's view without tracking dependencies.
		if (speculative && active_effect !== null && !is_destroying_effect) {
			const result = in_real_world(() => speculate(fn));
			return result === UNINITIALIZED ? fn() : result;
		}

		var was_eager = is_eager;

		try {
			is_eager = true;
			return in_real_world(fn);
		} finally {
			is_eager = was_eager;
		}
	}

	let version = version_map.get(active_reaction);

	if (version === undefined) {
		version = source(0);
		version_map.set(active_reaction, version);

		if (DEV) {
			version.label = '$state.eager version';
		}
	}

	get(version);

	// Record the real-world versions of the dependencies for `eager_flush`.
	var value = in_real_world(() => {
		var result = /** @type {T | typeof UNINITIALIZED} */ (UNINITIALIZED);
		var effect = eager_effect(() => {
			result = speculative ? speculate(fn) : fn();
		});

		// Unlike $inspect, this effect never reruns. Bumping the version
		// causes the reader to recreate it instead.
		effect.fn = null;
		version_map.set(effect, version);

		// A failed read didn't display the versions it tracked. Retry on the
		// next invalidation even if a derived recovers to its previous value.
		if (result === UNINITIALIZED) effect.dv = null;
		return result;
	});

	// A failed eager read becomes an ordinary read. The reader now also
	// depends on the values in this view, so it retries when they commit.
	if (value !== UNINITIALIZED) return value;

	var previous = eager_fallback;
	eager_fallback = active_reaction;
	try {
		return fn();
	} finally {
		eager_fallback = previous;
	}
}

/**
 * Run `fn` with the real world (i.e. the latest values) as the active view, regardless of which batch is active
 * @template T
 * @param {() => T} fn
 */
export function in_real_world(fn) {
	var previous_batch_values = batch_values;
	var previous_view_cache = view_cache;
	var previous_view_batch = view_batch;

	// the real world doesn't belong to a batch, so what runs in it doesn't touch the active batch's records
	view_batch = null;
	if (async_mode_flag) batch_values = view_cache = null;

	try {
		return fn();
	} finally {
		if (async_mode_flag) {
			batch_values = previous_batch_values;
			view_cache = previous_view_cache;
		}
		view_batch = previous_view_batch;
	}
}

/**
 * Mark all the effects inside a skipped branch clean, so that they can be correctly
 * rescheduled later (if the branch survives, its effects are re-validated, see `unskip_effect`)
 * @param {Effect} effect
 * @param {number} min_version skip branches whose traversal stamp is below this (`0` to reset unconditionally)
 */
function reset_branch(effect, min_version) {
	// untouched branch = nothing dirty inside, no need to traverse further
	if (min_version !== 0 && (effect.f & BRANCH_EFFECT) !== 0 && effect.wv < min_version) {
		return;
	}

	set_signal_status(effect, 0);

	var e = effect.first;
	while (e !== null) {
		reset_branch(e, min_version);
		e = e.next;
	}
}

/**
 * Creates a 'fork', in which state changes are evaluated but not applied to the DOM.
 * This is useful for speculatively loading data (for example) when you suspect that
 * the user is about to take some action.
 *
 * Frameworks like SvelteKit can use this to preload data when the user touches or
 * hovers over a link, making any subsequent navigation feel instantaneous.
 *
 * The `fn` parameter is a synchronous function that modifies some state. The
 * state changes will be reverted after the fork is initialised, then reapplied
 * if and when the fork is eventually committed.
 *
 * When it becomes clear that a fork will _not_ be committed (e.g. because the
 * user navigated elsewhere), it must be discarded to avoid leaking memory.
 *
 * @param {() => void} fn
 * @returns {Fork}
 * @since 5.42
 */
export function fork(fn) {
	if (!async_mode_flag) {
		e.experimental_async_required({ name: 'fork' });
	}

	if (active_effect !== null || is_flush_blocked()) {
		e.fork_timing();
	}

	var batch = flushSync(() => {
		var batch = Batch.ensure();
		batch.is_fork = true;

		try {
			in_real_world(() => {
				batch_values = new Map();
				view_cache = new Map();
				view_batch = batch;

				fn();
			});
		} catch (error) {
			batch.discard();
			batch.deactivate();
			throw error;
		}

		return batch;
	});

	var settled = batch.settled();
	var committed = false;
	var discarded = false;

	return {
		commit: async () => {
			if (active_effect !== null || is_flush_blocked()) {
				e.fork_timing();
			}

			if (committed) {
				await settled;
				return;
			}

			if (discarded) {
				e.fork_discarded();
			}

			if (!batch.linked) {
				// batch was made obsolete by later changes
				committed = true;
				return;
			}

			committed = true;
			batch.is_fork = false;

			// Apply the changes to the real world. They keep the versions they had in the fork,
			// so that everything the fork computed remains valid (processing the batch
			// re-validates everything that depends on them, see `#process`)
			for (const [source, entry] of batch.current) {
				const later = later_writer(batch, source);

				if (later !== null) {
					// in order, the fork's write comes before the later batch's, which replaces it
					later.previous.set(source, entry);
				} else {
					batch.mark(source, MAYBE_DIRTY);
					apply(source, entry);
					batch.apply_fork_write(source);
				}
			}

			if (DEV && eager_effects.size > 0) {
				flush_eager_effects();
			}

			batch.flush();
			await settled;
		},
		discard: () => {
			if (!committed && batch.linked) {
				batch.discard();
			}

			discarded = true;
		}
	};
}

/**
 * Forcibly remove all current batches, to prevent cross-talk between tests
 */
export function clear() {
	first_batch = last_batch = null;
	pending_boundaries.clear();
	first_async_owners?.clear();
}
