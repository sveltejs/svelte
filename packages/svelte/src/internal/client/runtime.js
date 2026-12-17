/** @import { BatchRecord, BatchValue, Derived, DerivedRecord, Effect, Reaction, Source, Value } from '#client' */
import { DEV } from 'esm-env';
import { get_descriptors, get_prototype_of, includes, index_of } from '../shared/utils.js';
import {
	destroy_block_effect_children,
	destroy_effect_children,
	effect_tracking,
	execute_effect_teardown
} from './reactivity/effects.js';
import {
	DIRTY,
	MAYBE_DIRTY,
	DERIVED,
	DESTROYED,
	BRANCH_EFFECT,
	STATE_SYMBOL,
	BLOCK_EFFECT,
	ROOT_EFFECT,
	CONNECTED,
	FORK_CONNECTED,
	REACTION_IS_UPDATING,
	STALE_REACTION,
	ERROR_VALUE,
	HAS_ABORT_CONTROLLER,
	MANAGED_EFFECT,
	REACTION_RAN,
	ASYNC,
	ASSIGNED
} from './constants.js';
import {
	reactivity_loss_tracker,
	execute_derived,
	freeze_derived_effects,
	recent_async_deriveds,
	unfreeze_derived_effects,
	update_derived,
	get_view
} from './reactivity/deriveds.js';
import { async_mode_flag, tracing_mode_flag, custom_renderers_flag } from '../flags/index.js';
import { tracing_expressions } from './dev/tracing.js';
import { get_error } from '../shared/dev.js';
import {
	component_context,
	dev_current_component_function,
	dev_stack,
	is_runes,
	set_component_context,
	set_dev_current_component_function,
	set_dev_stack
} from './context.js';
import {
	Batch,
	batch_values,
	current_batch,
	first_batch,
	flushSync,
	is_eager,
	speculating,
	push_teardown_context,
	teardown_context,
	unpruned,
	view_batch,
	view_cache
} from './reactivity/batch.js';
import { handle_error } from './error-handling.js';
import { UNINITIALIZED } from '../../constants.js';
import { captured_signals } from './legacy.js';
import { without_reactive_context } from './dom/elements/bindings/shared.js';
import { set_signal_status, update_derived_status } from './reactivity/status.js';
import { merge_target } from './reactivity/async.js';
import * as e from './errors.js';
import * as w from './warnings.js';
import { push_renderer, pop_renderer } from './custom-renderer/state.js';

export let is_destroying_effect = false;

/** The write version when the running teardown started — later writes happened in it, and aren't reverted */
export let teardown_version = 0;

/**
 * @param {boolean} value
 * @param {number} [version]
 */
export function set_is_destroying_effect(value, version = write_version) {
	is_destroying_effect = value;
	teardown_version = version;
}

/**
 * The result of the latest run of a derived in a teardown, which only the teardown sees: `update_dependencies` sets
 * it — that's where the run's dependencies, which determine its version, are known — instead of storing the run, and
 * `teardown_view` takes it right after `execute_derived`
 * @type {BatchValue}
 */
let teardown_run = { v: undefined, wv: 0, e: false, assigned: false };

/** @type {null | Reaction} */
export let active_reaction = null;

/**
 * The reaction whose dependencies are being collected. Unlike `active_reaction`, this
 * stays set when tracking is temporarily disabled (for example, during a teardown).
 * @type {null | Reaction}
 */
let updating_reaction = null;

export let untracking = false;

/** @param {null | Reaction} reaction */
export function set_active_reaction(reaction) {
	active_reaction = reaction;
}

/** @type {null | Effect} */
export let active_effect = null;

/** @param {null | Effect} effect */
export function set_active_effect(effect) {
	active_effect = effect;
}

/**
 * When sources are created within a reaction, reading and writing
 * them within that reaction should not cause a re-run
 * @type {null | Set<Value>}
 */
export let current_sources = null;

/** @param {Value} value */
export function push_reaction_value(value) {
	if (
		active_reaction !== null &&
		((!async_mode_flag && (active_reaction.f & REACTION_IS_UPDATING) !== 0) ||
			(active_reaction.f & DERIVED) !== 0)
	) {
		(current_sources ??= new Set()).add(value);
	}
}

/**
 * The dependencies of the reaction that is currently being executed. In many cases,
 * the dependencies are unchanged between runs, and so this will be `null` unless
 * and until a new dependency is accessed (see `get_skipped_deps`)
 * @type {null | Value[]}
 */
export let new_deps = null;

/**
 * In a batch view, record derived versions at read time — a write may evict or replace the
 * cached value before the run ends. `update_record` fills in the sources and keeps this as `dv`.
 * @type {number[] | null}
 */
let view_read_versions = null;

/**
 * Tracks writes that the effect it's executed in doesn't listen to yet,
 * so that the dependency can be added to the effect later on if it then reads it
 * @type {null | Value[]}
 */
let untracked_writes = null;

/** @param {Value} source */
export function record_write(source) {
	// In a teardown or a restored async context, the effect can be active without
	// an update_reaction call on the stack to consume these writes.
	if (updating_reaction !== null) {
		(untracked_writes ??= []).push(source);
	}
}

/**
 * @type {number} Used by sources and deriveds for handling updates: every new value — whether it is
 * the real-world (i.e. latest) one, or only exists within a batch — gets a new version. Versions
 * identify values, they are only ever compared for equality (except for `$inspect.trace`).
 * Version starts from 1 so that unowned deriveds differentiate between a created effect and a run one for tracing
 **/
export let write_version = 1;

/**
 * Each run owns the slots [read_start, read_end). A signal's `rv` is its slot, or 0 if unread.
 * This tells us both whether we've read it in this run and its index in the dependencies.
 * Only runs with outer reads need to save previous slots. Push those contiguously,
 * regardless of how many dependencies the outermost run has read.
 * @type {number[]}
 */
const read_stack = [];
let read_start = 1;
let read_end = 1;

/** The run's reads consist of a reused prefix of `reaction.deps` followed by `new_deps`. */
export function get_skipped_deps() {
	return read_end - read_start - (new_deps === null ? 0 : new_deps.length);
}

let update_id = 0;
export let update_version = 0;

/** @param {number} value */
export function set_update_version(value) {
	update_version = value;
}

/**
 * We reserve 0 for when no check is in progress, so the outermost read starts at 1
 * before checking any dependencies. We only use the count to decide when to start memoizing.
 */
let checked_deps = 0;

/**
 * Successfully checked disconnected deriveds, valid only within that read: `null` for a check in the real world,
 * else what `get_view` resolved in the active view (which doesn't change during a read) — which the view's cache
 * can't hold, since nothing would remove it when it becomes stale. With the version it had, since it can be the
 * derived itself (its global state applies), whose run a real-world evaluation can replace
 * @type {Map<Derived, { entry: Derived | DerivedRecord | BatchValue, wv: number } | null> | null}
 */
export let derived_checks = null;

/**
 * `is_dirty` and `get_view` snapshot this before checking dependencies. If a write or abort
 * invalidates the check before it finishes, don't put its result in `derived_checks` (which
 * may not have been allocated yet) or, for a connected derived, the batch's `view_cache`.
 * Computing a new derived value doesn't invalidate checks of the same inputs.
 */
export let derived_checks_version = 0;

export function invalidate_derived_checks() {
	if (checked_deps !== 0 || batch_values !== null) {
		derived_checks?.clear();
		derived_checks_version++;
	}
}

/** End an outermost derived read (see `get`) */
function end_derived_checks() {
	checked_deps = 0;
	derived_checks = null;
}

/**
 * What `get_view` resolved for a disconnected derived earlier in the current outermost derived read, if anything
 * @param {Derived} derived
 * @returns {Derived | DerivedRecord | BatchValue | undefined}
 */
export function get_view_check(derived) {
	if (derived_checks === null) return;

	var check = derived_checks.get(derived);
	if (check && check.entry.wv === check.wv) return check.entry;
}

/** @param {boolean} [is_derived] A computed result, rather than an explicit write (including a derived assignment). */
export function increment_write_version(is_derived = false) {
	if (!is_derived) invalidate_derived_checks();
	return ++write_version;
}

/**
 * The version `signal` has in the active view of the world, bringing deriveds up to date
 * @param {Value} signal
 */
export function version_of(signal) {
	if (batch_values === null) {
		update_derived(signal);
		return signal.wv;
	}

	if ((signal.f & DERIVED) !== 0) {
		return get_view(/** @type {Derived} */ (signal)).wv;
	}

	return (batch_values.get(signal) ?? signal).wv;
}

/**
 * Whether the values with the given versions are (still) what `deps` hold in the active view of the world.
 * Dependencies are checked in order and deriveds are brought up to date along the way, so that we
 * don't evaluate a derived that the reaction would no longer read (e.g. `a ? b : c` where `a` changed)
 * @param {Value[] | null} deps
 * @param {number[]} dv
 * @param {Effect | null} [owner] the owner, if it was alive when the check began
 */
export function is_current(deps, dv, owner = null) {
	if (deps !== null) {
		// Within an outermost derived read in a batch's view, as in `is_dirty` for the real world: only pay
		// for a memo once repeated paths through the graph might be expensive (see `get_view_check`)
		if (checked_deps !== 0 && batch_values !== null) {
			checked_deps += dv.length;

			if (checked_deps > 100000) derived_checks ??= new Map();
		}

		for (var i = 0; i < dv.length; i++) {
			var version = version_of(deps[i]);

			// A dependency can throw into a boundary that destroys the owner. The result
			// of this check will be discarded, so don't evaluate the rest of the graph.
			if (is_destroyed(owner)) return true;

			if (version !== dv[i]) return false;
		}
	}

	return true;
}

/**
 * Whether none of `deps` has been written since the version `wv` in the active view of the world, which is
 * how a value assigned to a derived (whose version is `wv`) holds: until one of the values read by the run
 * that applies in the view (see `get_view`) is written after it. Comparing versions with those the
 * dependencies had at the time of the assignment, like `is_current` does, wouldn't work: a view might undo
 * a write the assignment saw, and a committed fork might apply one it didn't see — but both writes happened
 * before the assignment, so they don't make it outdated.
 *
 * This (and its counterpart in `teardown_view`) is where versions are compared by order across views. That only works for versions of writes
 * (including assignments), which are allocated when the write happens. A derived's version is allocated when it is
 * evaluated, which can be after the assignment even if everything it read was written before it (e.g. because it is
 * evaluated lazily, or again in another view). So a derived only counts as changed if, in addition, one of the
 * values its run in the view read was written after the assignment
 * @param {Value[] | null} deps
 * @param {number} wv
 * @param {Effect | null} [owner] the owner, if it was alive when the check began
 * @param {Set<Derived | DerivedRecord | BatchValue> | null} [unchanged] runs that this walk found unchanged,
 * to avoid walking a derived that is reachable by more than one path (e.g. a diamond) once per path. Only valid
 * within one top-level call: `wv` and the view are fixed, and the walk itself doesn't write anything
 */
export function changed_since(deps, wv, owner = null, unchanged = null) {
	if (deps !== null) {
		for (var i = 0; i < deps.length; i++) {
			if (is_destroyed(owner)) return false;

			var dep = deps[i];

			if ((dep.f & DERIVED) === 0) {
				if (version_of(dep) > wv) return true;
				continue;
			}

			// the run of the derived that applies in the view, brought up to date — or a value assigned to it
			/** @type {Derived | DerivedRecord | BatchValue} */
			var run = /** @type {Derived} */ (dep);

			if (batch_values === null) {
				update_derived(/** @type {Derived} */ (dep));
			} else {
				run = get_view(/** @type {Derived} */ (dep));
			}

			if (is_destroyed(owner)) return false;

			// (an equal value keeps its version, so a derived whose value didn't change since doesn't count either)
			if (run.wv > wv) {
				var assigned = run === dep ? (dep.f & ASSIGNED) !== 0 : !('dv' in run);

				if (assigned) return true;

				// this run was already found to have no writes after `wv` below it
				if (unchanged === null) {
					unchanged = new Set();
				} else if (unchanged.has(run)) {
					continue;
				}

				if (changed_since(/** @type {DerivedRecord} */ (run).deps, wv, owner, unchanged)) {
					return true;
				}

				unchanged.add(run);
			}
		}
	}

	return false;
}

/**
 * For block/async effects returns the record of the {@link view_batch} (if any), else reaction itself.
 * @param {Reaction} reaction
 * @returns {Reaction | BatchRecord}
 */
export function run_of(reaction) {
	return (
		((reaction.f & (BLOCK_EFFECT | ASYNC)) !== 0 && view_batch?.get_record(reaction)) || reaction
	);
}

/**
 * The effect owning a reaction, if it is still alive. Checks started after teardown must
 * still reach `execute_derived`, which freezes the derived and warns about the stale read.
 * @param {Reaction} reaction
 * @returns {Effect | null}
 */
export function get_live_effect(reaction) {
	var effect =
		(reaction.f & DERIVED) !== 0
			? /** @type {Derived} */ (reaction).parent
			: /** @type {Effect} */ (reaction);

	return is_destroyed(effect) ? null : effect;
}

/** @param {Effect | null} effect */
export function is_destroyed(effect) {
	return effect !== null && (effect.f & DESTROYED) !== 0;
}

/**
 * Determines whether a derived or effect is dirty.
 * If it is MAYBE_DIRTY (or an assigned derived) and isn't, will set the status to 0.
 * Deriveds are only checked like this in the real world — within the view of a batch,
 * see {@link get_view}. Effects are checked against the run that applies (see `run_of`).
 * @param {Reaction} reaction
 * @returns {boolean}
 */
export function is_dirty(reaction) {
	var flags = reaction.f;

	if ((flags & (DIRTY | MAYBE_DIRTY)) === 0) {
		return false;
	}

	if ((flags & (DIRTY | ASSIGNED)) === DIRTY) return true;

	var owner = get_live_effect(reaction);

	if ((flags & ASSIGNED) !== 0) {
		// A value assigned to a derived holds until one of its dependencies is written after it, which its flags
		// can't tell: writes that don't change the real world (e.g. those of a fork) mark the derived, too
		if (changed_since(reaction.deps, reaction.wv, owner)) return true;
	} else {
		var run = run_of(reaction);
		var deps = run.deps;
		var dv = run.dv;

		if (dv === null) return true;

		if (batch_values === null) {
			var checking = checked_deps !== 0;
			var checks_version = derived_checks_version;

			if (checking) {
				checked_deps += dv.length;
				// As in Batch#mark, only pay for a memo once repeated paths through the graph
				// might be expensive. Small derived reads don't allocate a memo.
				if (checked_deps > 100000) {
					derived_checks ??= new Map();
					if (
						(flags & CONNECTED) === 0 &&
						derived_checks.get(/** @type {Derived} */ (reaction)) === null
					) {
						return false;
					}
				}
			}

			if (!is_current(deps, dv, owner)) return true;

			// A write may have invalidated dependencies we already visited. Clearing the
			// memo alone wouldn't stop this in-flight check from adding a stale result.
			if (
				checking &&
				(flags & (CONNECTED | DERIVED)) === DERIVED &&
				checks_version === derived_checks_version &&
				!is_destroyed(owner)
			) {
				// The memo may have been allocated while checking a dependency. Disconnected
				// deriveds must stay MAYBE_DIRTY, but need not be checked once per path.
				derived_checks?.set(/** @type {Derived} */ (reaction), null);
			}
		} else if (!is_current(deps, dv, owner)) {
			return true;
		}
	}

	if (is_destroyed(owner)) return false;

	if ((flags & CONNECTED) !== 0) {
		set_signal_status(reaction, 0);
	}

	return false;
}

/**
 * @param {Value} value
 * @param {Effect} effect
 * @param {Set<Reaction>} [seen]
 */
function schedule_possible_effect_self_invalidation(value, effect, seen) {
	var reactions = value.reactions;
	if (reactions === null) return;

	if (!async_mode_flag && current_sources !== null && current_sources.has(value)) {
		return;
	}

	// Visiting a sibling derived can allocate `seen`, but doesn't make a direct dependency indirect.
	var status = seen === undefined ? DIRTY : MAYBE_DIRTY;

	for (var i = 0; i < reactions.length; i++) {
		var reaction = reactions[i];

		if ((reaction.f & DERIVED) !== 0) {
			var derived = /** @type {Derived} */ (reaction);

			// Shared deriveds can be reached through many paths, but only need to be walked once.
			seen ??= new Set();
			if (seen.has(derived)) continue;
			seen.add(derived);

			schedule_possible_effect_self_invalidation(derived, effect, seen);
		} else if (effect === reaction) {
			// TODO 6.0 replace `Batch.ensure()` with `current_batch` — it
			// only exists because in Svelte 5 a `flushSync` could null
			// out the current batch, so we have to create a new one
			Batch.ensure().schedule(effect, status);
		}
	}
}

/**
 * The controller of the signal of the run in progress, if it asked for one (see `get_abort_signal`). Once the run is
 * done, it's stored with the run: on the reaction for its global run, or on the record a batch holds of it
 * @type {AbortController | null}
 */
export let abort_controller = null;

/**
 * Whether `getAbortSignal()` was ever called. Until then `abort_controller` is `null`, no reaction has the
 * `HAS_ABORT_CONTROLLER` flag, and every `ac` (of reactions and of batch records) is `null`/`undefined`, so
 * code that handles abort signals can be skipped. Since this is only assigned in `get_abort_signal`, bundlers
 * treat it as `false` when that isn't bundled, and remove the abort-signal handling it guards from apps that
 * don't use `getAbortSignal()`. It must be the first operand of those guards so that they can be folded away
 */
export let abort_signals_used = false;

/**
 * The signal of the run of `reaction` that is in progress. Its controller is stored with the run once it's done
 * (see `set_global_signal` and `update_record`) — `reaction.ac` is the previous global run's until then
 * @param {Reaction} reaction
 */
export function get_abort_signal(reaction) {
	if ((reaction.f & REACTION_IS_UPDATING) === 0) {
		// for now, disallow calling `getAbortSignal()` after an `await`. we could
		// potentially relax this restriction in future, but it adds complexity
		e.get_abort_signal_after_await();
	}

	abort_signals_used = true;
	reaction.f |= HAS_ABORT_CONTROLLER;

	return (abort_controller ??= new AbortController()).signal;
}

/** @param {AbortController | null | undefined} controller */
function abort_signal(controller) {
	if (abort_signals_used && controller) {
		without_reactive_context(() => controller.abort(STALE_REACTION));
	}
}

/**
 * Abort the signal of a record of `reaction` that a batch replaces or drops — unless another batch holds the
 * record, too (see `keep_global_run`), in which case it aborts once the last one lets go of it
 * @param {Reaction} reaction
 * @param {BatchRecord | undefined} record
 * @param {boolean} [rerun] whether `reaction` is about to run again (see `abort_replaced`). The active batch
 * and the batches that the new run supersedes still hold the record then, but don't count
 */
export function abort_record(reaction, record, rerun = false) {
	if (!abort_signals_used || !record?.ac) return;

	for (var b = first_batch; b !== null; b = b.next) {
		if (
			b.records?.get(reaction) === record &&
			!(rerun && (b === view_batch || supersedes(current_batch, b)))
		) {
			return;
		}
	}

	abort_signal(record.ac);
	record.ac = null;
}

/**
 * Before `reaction` runs again, abort the signals of the runs it replaces: its run in the active batch (which the
 * new run replaces either way, see `update_record`), its global run if the new run is going to replace that one,
 * and the runs of earlier batches that a run in a real batch supersedes (see `supersedes`). (Forks stay
 * independent until they're committed or discarded.) Whether a derived's run in a view replaces the global run
 * is only known once it's done (see `set_global_signal`) — unless the global run is outdated in the real world
 * anyway
 * @param {Reaction} reaction
 * @param {number} flags
 */
function abort_replaced(reaction, flags) {
	var batch = current_batch;
	var is_derived = (flags & DERIVED) !== 0;

	// a teardown's run of a derived doesn't replace anything (see `teardown_view`)
	if (is_derived && is_destroying_effect && !is_eager) return;

	var real = batch === null || !batch.is_fork;

	abort_record(reaction, view_batch?.records?.get(reaction), true);

	if (is_derived ? batch_values === null || (real && is_outdated(reaction)) : real) {
		// (the controller stays referenced until the new run is stored, see `keep_global_run`)
		abort_signal(reaction.ac);
	}

	for (var b = first_batch; b !== null; b = b.next) {
		if (supersedes(batch, b)) abort_record(reaction, b.records?.get(reaction), true);
	}
}

/**
 * The run that just ended is the global state of `reaction`: its signal replaces the global run's, which aborts —
 * unless other batches took that run over, along with its signal (see `keep_global_run`)
 * @param {Reaction} reaction
 */
function set_global_signal(reaction) {
	abort_signal(reaction.ac);
	reaction.ac = abort_controller;
}

/**
 * Whether a run is invalid or a dependency's real-world version has changed.
 * This does not evaluate derived dependencies, which may themselves be outdated.
 * @param {Reaction | BatchRecord} run
 */
export function is_outdated({ deps, dv }) {
	return dv === null || dv.some((version, i) => /** @type {Value[]} */ (deps)[i].wv !== version);
}

/**
 * Whether a run in `batch` supersedes the runs of batch `other`, so that their signals abort (see `abort_replaced`):
 * a run in a real batch supersedes those of earlier batches whose writes it saw — because it ran in the real world,
 * or in a view that folds them, or undoes none of their writes (e.g. because they committed, see `Batch#activate`).
 * The runs of other earlier batches read their writes, which this run didn't see, so they still apply in their
 * views. Forks stay independent until they're committed or discarded
 * @param {Batch | null} batch
 * @param {Batch} other
 */
function supersedes(batch, other) {
	return (
		batch !== null &&
		!batch.is_fork &&
		!other.is_fork &&
		other.id < batch.id &&
		(batch_values === null || other.previous.size === 0 || batch.folded.includes(other))
	);
}

/**
 * Abort all signals of `reaction` (see `getAbortSignal`), e.g. because it's destroyed.
 * Returns whether a run had requested a signal, even if it was already aborted
 * @param {Reaction} reaction
 */
export function abort_all(reaction) {
	if (!abort_signals_used || (reaction.f & HAS_ABORT_CONTROLLER) === 0) return false;
	reaction.f ^= HAS_ABORT_CONTROLLER;

	abort_signal(reaction.ac);
	reaction.ac = null;

	for (var b = first_batch; b !== null; b = b.next) {
		var record = b.records?.get(reaction);

		if (record?.ac) {
			abort_signal(record.ac);
			record.ac = null;
		}
	}

	return true;
}

/**
 * Whether or not we should unconditionally record a reaction run within a batch, as opposed
 * to updating the signal directly. True for async effects, and previously-initialized
 * block effects (as long as they run during traversal, rather than on commit)
 * @param {number} flags
 */
function is_recorded_effect(flags) {
	if (
		(flags & ASYNC) === 0 &&
		(flags & (BLOCK_EFFECT | REACTION_RAN)) !== (BLOCK_EFFECT | REACTION_RAN)
	) {
		return false;
	}

	return view_batch !== null && view_batch === current_batch;
}

/** @param {Reaction} reaction */
export function update_reaction(reaction) {
	const batch = current_batch;
	var previous_deps = new_deps;
	var previous_read_start = read_start;
	var previous_view_read_versions = view_read_versions;
	var previous_untracked_writes = untracked_writes;
	var previous_reaction = active_reaction;
	var previous_updating_reaction = updating_reaction;
	var previous_sources = current_sources;
	var previous_component_context = component_context;
	var previous_untracking = untracking;
	var previous_update_version = update_version;

	var flags = reaction.f;
	var deps = reaction.deps;

	read_start = read_end;
	new_deps = /** @type {null | Value[]} */ (null);
	view_read_versions = null;
	untracked_writes = null;
	active_reaction = (flags & (BRANCH_EFFECT | ROOT_EFFECT)) === 0 ? reaction : null;

	current_sources = null;
	updating_reaction = reaction;
	set_component_context(reaction.ctx);
	untracking = false;
	update_version = ++update_id;

	var previous_abort_controller = abort_controller;
	abort_controller = null;

	if (abort_signals_used && (flags & HAS_ABORT_CONTROLLER) !== 0) {
		abort_replaced(reaction, flags);
	}

	try {
		reaction.f |= REACTION_IS_UPDATING;
		var fn = /** @type {Function} */ (reaction.fn);
		var result = fn();
		reaction.f |= REACTION_RAN;
		update_dependencies(reaction, flags, result, false);

		// If we're inside an effect and we have untracked writes, then we need to
		// ensure that if any of those untracked writes result in re-invalidation
		// of the current effect, then that happens accordingly
		if (
			untracked_writes !== null &&
			is_runes() &&
			!untracking &&
			// bail out if the effect didn't read anything
			read_end > read_start &&
			(reaction.f & (DERIVED | MAYBE_DIRTY | DIRTY)) === 0
		) {
			for (var i = 0; i < /** @type {Source[]} */ (untracked_writes).length; i++) {
				schedule_possible_effect_self_invalidation(
					untracked_writes[i],
					/** @type {Effect} */ (reaction)
				);
			}
		}

		if (
			untracked_writes !== null &&
			previous_reaction !== null &&
			previous_reaction === previous_updating_reaction &&
			previous_reaction !== reaction
		) {
			if (previous_untracked_writes === null) {
				previous_untracked_writes = untracked_writes;
			} else {
				previous_untracked_writes.push(.../** @type {Source[]} */ (untracked_writes));
			}
		}

		return result;
	} catch (error) {
		var value = error;

		try {
			if (speculating && (flags & DERIVED) !== 0) throw error;
			value = handle_error(error);
		} finally {
			// Still commit the deps read before the throw, otherwise deriveds connected by this run keep no reader
			// and the reaction never re-runs when they change. For a derived, the error is the value of the run
			// (`get` throws it) — unless an error boundary took care of it
			update_dependencies(reaction, flags, value, value === error);
		}

		return value;
	} finally {
		var signal = /** @type {AbortController | null} */ (abort_controller)?.signal;

		if (abort_signals_used && batch !== null && signal !== undefined) {
			// The reaction that requested the signal identifies the merge target, even if
			// another reaction awaits its result (e.g. `let promise = $derived(load(...))`).
			signal.addEventListener('abort', () => {
				if (current_batch !== null) {
					const target = merge_target(batch);

					if (target !== current_batch && target.linked && !target.is_fork) {
						(current_batch.merge_requests ??= new Set()).add(target);
					}
				}
			});
		}

		// Restore the new suffix before the reused prefix, in reverse read order.
		if (new_deps !== null) restore_reads(new_deps, new_deps.length);
		if (deps !== null) restore_reads(deps, get_skipped_deps());

		reaction.f ^= REACTION_IS_UPDATING;
		read_end = read_start;
		read_start = previous_read_start;
		new_deps = previous_deps;
		view_read_versions = previous_view_read_versions;
		untracked_writes = previous_untracked_writes;
		active_reaction = previous_reaction;
		updating_reaction = previous_updating_reaction;
		current_sources = previous_sources;
		set_component_context(previous_component_context);
		untracking = previous_untracking;
		update_version = previous_update_version;
		abort_controller = previous_abort_controller;
	}
}

/**
 * @param {Value[]} deps
 * @param {number} length
 */
function restore_reads(deps, length) {
	if (read_start === 1) {
		for (let i = 0; i < length; i++) deps[i].rv = 0;
	} else {
		for (let i = length - 1; i >= 0; i--) deps[i].rv = /** @type {number} */ (read_stack.pop());
	}
}

/**
 * Store the result of the current run of `reaction` where it belongs — the versions of the
 * values it read and, for a derived, its value — and update the edges of the graph.
 *
 * A run belongs to the real world — and becomes the reaction's global state — unless
 * - it is a derived that read values which aren't the latest ones (it is then stored in the batch
 *   whose view of the world it ran in, see {@link get_view})
 * - it is an effect run that belongs to a batch (see {@link update_record})
 * - it is a derived evaluated in a teardown, in which case only the teardown sees it (see `teardown_view`)
 *
 * The edges of the graph (`reaction.edges` and the `reactions` of its dependencies) are a
 * superset of the dependencies of every live record, so that changes to any of them reach
 * the reaction. Global runs prune edges that neither the new run nor any batch record needs.
 * @param {Reaction} reaction
 * @param {number} flags the flags of the reaction before the run
 * @param {any} value the value of the run (only relevant for deriveds)
 * @param {boolean} error whether the value is an error
 */
function update_dependencies(reaction, flags, value, error) {
	var deps = reaction.deps;
	var length = read_end - read_start;
	var dv = reaction.dv;

	// an effect can be destroyed while it runs, e.g. by an error boundary
	if ((reaction.f & DESTROYED) !== 0) {
		abort_signal(abort_controller);
		return;
	}

	// ...and so can the last reaction of a derived, which aborts the derived's signals, see `remove_reaction`.
	// `abort_all` removed the flag that the run in progress set, so its signal is still to be aborted
	if (
		abort_signals_used &&
		abort_controller !== null &&
		(reaction.f & HAS_ABORT_CONTROLLER) === 0
	) {
		abort_signal(abort_controller);
		abort_controller = null;
	}

	if ((flags & DERIVED) !== 0 && is_destroying_effect && !is_eager) {
		store_teardown_run(deps, length, flags, value, error);
		return;
	}

	// A run of a derived in the real world is its new global state. Other batches may still see the current one
	// (in a view, whether a derived's run is a global one is decided by `update_record`)
	if (
		(flags & DERIVED) !== 0 &&
		batch_values === null &&
		first_batch !== null &&
		first_batch.next !== null
	) {
		keep_global_run(/** @type {Derived} */ (reaction), flags);
	}

	// Fast path: the reaction read the same values as before, in the real world, and has no other edges
	if (
		new_deps === null &&
		batch_values === null &&
		dv !== null &&
		length === deps?.length &&
		reaction.edges === deps &&
		(flags & (BLOCK_EFFECT | ASYNC)) === 0
	) {
		// The run saw what its dependencies hold now — a write during the run after it read
		// the value marks it dirty (see `Batch#schedule`), so it doesn't take effect here
		for (var i = 0; i < length; i++) dv[i] = deps[i].wv;
		if (dv.length !== length) dv.length = length;

		if ((flags & DERIVED) !== 0) set_derived_value(/** @type {Derived} */ (reaction), value, error);
		if (abort_signals_used && (reaction.ac || abort_controller)) set_global_signal(reaction);

		return;
	}

	update_record(reaction, flags, length, value, error);
}

/**
 * Make `value` the (real-world) value of `derived` — it keeps its version if it is the same value
 * @param {Derived} derived
 * @param {any} value
 * @param {boolean} error
 */
function set_derived_value(derived, value, error) {
	if (speculating && error) {
		// Keep the edges from the failed attempt, but don't publish the error
		// or let another view reuse this run. A normal read must try again.
		derived.dv = null;
		set_signal_status(derived, DIRTY);
		return;
	}

	// a run replaces a value that was assigned to the derived
	var flags = derived.f & ~ASSIGNED;

	if (error || (flags & ERROR_VALUE) !== 0 || !derived.equals(value)) {
		derived.v = value;
		derived.wv = increment_write_version(true);
		flags = error ? flags | ERROR_VALUE : flags & ~ERROR_VALUE;
	}

	derived.f = flags;
	update_derived_status(derived);
}

/**
 * The general case of `update_dependencies`, which
 * 1. decides where the run belongs: to the batch whose view of the world is active (as a record, see
 *    `Batch#records`), or to the real world (as the reaction's global state)
 * 2. records the versions of the values the run read (`dv`)
 * 3. updates the edges of the graph
 * 4. stores the run where it belongs
 * @param {Reaction} reaction
 * @param {number} flags the flags of the reaction before the run
 * @param {number} length the number of values the run read
 * @param {any} value the value of the run (only relevant for deriveds)
 * @param {boolean} error whether the value is an error
 */
function update_record(reaction, flags, length, value, error) {
	// Block and async effects that run while a batch is processed produce a result for that batch (the
	// branch it selected, the value an async expression resolved to for it), which it keeps until it
	// commits. The first run of a block effect is the exception — it creates (and commits) its initial
	// branch. (Whether a derived's run belongs to a batch depends on what it read, see below)
	var should_record = is_recorded_effect(flags);

	var deps = reaction.deps;
	var read = deps;
	var skipped_deps = get_skipped_deps();
	if (new_deps !== null || skipped_deps !== deps?.length) {
		read =
			skipped_deps === 0
				? new_deps
				: /** @type {Value[]} */ (deps).slice(0, skipped_deps).concat(new_deps ?? []);
	}

	// Only a global run in the real world can update its versions in place.
	var dv = (!should_record && batch_values === null ? reaction.dv : view_read_versions) ?? [];

	if (batch_values === null) {
		for (var i = 0; i < length; i++) dv[i] = /** @type {Value[]} */ (read)[i].wv;
	} else {
		// As in the real world, use the source versions at the end of the run.
		// `get` already recorded the derived versions before any cache invalidation.
		for (i = 0; i < length; i++) {
			var dep = /** @type {Value[]} */ (read)[i];
			if ((dep.f & DERIVED) === 0) {
				dv[i] = (batch_values.get(dep) ?? dep).wv;
			} else {
				dv[i] ??= -1;
			}
		}
	}

	if (batch_values !== null && (flags & DERIVED) !== 0) {
		// A derived's run belongs to the batch if the view overrides an assignment to it
		// or if any dependency it read isn't the current real-world version.
		var derived = /** @type {Derived} */ (reaction);
		var written = batch_values.get(derived);
		should_record = written !== undefined && written.wv !== derived.wv;

		for (i = 0; !should_record && i < length; i++) {
			dep = /** @type {Value[]} */ (read)[i];
			should_record = dv[i] !== dep.wv || (dep.f & (DIRTY | MAYBE_DIRTY)) !== 0;
		}

		if (!should_record) keep_global_run(derived, flags);
	}

	if (dv.length !== length) dv.length = length;

	var tracking = effect_tracking() && (reaction.f & CONNECTED) !== 0;
	var edges = reaction.edges;

	// A block, async effect or imperative read can see new dependencies before the
	// DOM does. Only a global run during commit can immediately replace its edges.
	var defer = should_record;
	var displayed;
	if (
		async_mode_flag &&
		tracking &&
		(flags & DERIVED) !== 0 &&
		first_batch !== null &&
		// Even the very first run can be displayed without becoming the global run.
		(edges !== null || should_record)
	) {
		defer ||= current_batch !== null || view_batch === null;
		if (defer && (read !== deps || edges !== deps)) {
			const derived = /** @type {Derived} */ (reaction);
			displayed = unpruned.get(derived);

			// A user effect can first read a private run after the render snapshot.
			// Keep that run too, unless it already sees the next batch's writes.
			if (
				should_record &&
				current_batch !== view_batch &&
				(current_batch === null || is_shared_run(read, current_batch))
			) {
				unpruned.set(derived, read);
			} else if (displayed === undefined) {
				unpruned.set(derived, deps);
			}
		}
	}

	var keep = defer || has_batch_record(reaction);
	if (defer && edges !== null && displayed === undefined) {
		if (new_deps !== null) {
			// Keep the new reads first, followed by old edges we didn't read again.
			const next = /** @type {Value[]} */ (read).slice();
			for (dep of edges) {
				if (dep.rv < read_start) next.push(dep);
			}
			if (tracking) for (dep of new_deps) add_reaction(dep, reaction, edges);
			reaction.edges = next.length === length ? read : next;
		}
	} else if (!keep && edges === deps) {
		// The edges are exactly what the previous global run read (if anything), so — as on `main` —
		// the values this run read again, in the same order, stay connected, and the rest is replaced
		if (edges !== null) {
			for (i = skipped_deps; i < edges.length; i++) remove_reaction(reaction, edges[i]);
		}

		if (tracking && new_deps !== null) {
			for (dep of new_deps) (dep.reactions ??= []).push(reaction);
		}

		reaction.edges = read;
	} else {
		// Don't retain intermediate selections until commit. Only keep the displayed
		// dependencies, the latest global run and any remaining batch records.
		var added = new Set(read);
		if (keep) {
			for (dep of displayed ?? []) added.add(dep);
			if (should_record) for (dep of deps ?? []) added.add(dep);
			for (var b = first_batch; b !== null; b = b.next) {
				if (b === view_batch) continue; // this run replaces the active batch's record
				for (dep of b.records?.get(reaction)?.deps ?? []) added.add(dep);
			}
		}

		// As in `prune_edges`, removing an edge can disconnect this very derived.
		reaction.edges = keep ? Array.from(added) : read;

		for (dep of edges ?? []) {
			if (!added.delete(dep)) remove_reaction(reaction, dep);
		}

		if (tracking && (reaction.f & CONNECTED) !== 0) {
			for (dep of added) (dep.reactions ??= []).push(reaction);
		}
	}

	if (should_record) {
		var batch = /** @type {Batch} */ (view_batch);

		(batch.records ??= new Map()).set(
			reaction,
			(flags & DERIVED) !== 0
				? {
						deps: read,
						dv,
						v: value,
						e: error,
						wv: derived_version(/** @type {Derived} */ (reaction), batch, value, error),
						ac: abort_controller
					}
				: { deps: read, dv, ac: abort_controller }
		);
	} else {
		reaction.deps = read;
		reaction.dv = dv;
		if (abort_signals_used && (reaction.ac || abort_controller)) set_global_signal(reaction);

		if ((flags & DERIVED) !== 0) {
			set_derived_value(/** @type {Derived} */ (reaction), value, error);

			// A record of the derived in the active batch is outdated now. (Effects never have one at this point:
			// their runs only become global outside of processing, on their first run, or once the batch commits,
			// whose records are promoted by then)
			view_batch?.records?.delete(reaction);
		}
	}
}

/**
 * A run of `derived` that becomes its global state replaces the current one, which other batches may still see:
 * their views differ from the real world, and can undo the writes that made it outdated. It is kept as a record in
 * each of them that doesn't have one, so that they don't evaluate the derived again — which would give an equal value
 * a new version, and re-run what saw the current one (restarting async work, for example). That's also the case if
 * the new value is equal, and so keeps its version: the derived itself would still run again, with whatever side
 * effects it has (like asking for a new abort signal). (Like any record, it is only used where it `is_current`)
 *
 * If the derived uses an abort signal, the kept run's may have been aborted when the derived ran again. Only the batches
 * that the new run supersedes (see `supersedes`) keep it regardless — it stays aborted for them until something it read
 * changes in their view. The others (forks, later batches) evaluate the derived again.
 *
 * A fork's run supersedes nothing, though, so the run it replaces isn't aborted: a batch may still be waiting for it.
 * Every other batch keeps it then, and the record takes over its signal, which aborts once no batch holds the record
 * anymore (see `abort_record`)
 * @param {Derived} derived
 * @param {number} flags the flags of the derived before the run
 */
function keep_global_run(derived, flags) {
	var dv = derived.dv;

	if (
		// no valid run, or one that doesn't depend on anything — which is only run again if it was invalidated
		dv === null ||
		dv.length === 0 ||
		// an assigned value isn't a run, see `get_view`
		(flags & ASSIGNED) !== 0
	) {
		return;
	}

	/** @type {DerivedRecord | undefined} */
	var record;

	var ac = abort_signals_used ? derived.ac : null;

	// whether the run's signal stays live, because a fork's view ran the derived (it's only aborted before the
	// derived runs again if the run was in the real world, see `abort_replaced`)
	var live = ac !== null && current_batch !== null && current_batch.is_fork && !ac.signal.aborted;

	for (var batch = first_batch; batch !== null; batch = batch.next) {
		if (batch !== view_batch && !batch.records?.has(derived)) {
			// otherwise, the run's signal was aborted when the derived ran again, or is about to be (see `set_global_signal`).
			// (A separate `if`, so that bundlers can remove it when `ac` is always `null`, see `abort_signals_used`)
			if (ac === null || live || supersedes(current_batch, batch)) {
				// All batches that retain this run share one record. (Its versions are copied: the
				// derived's next global run in the real world updates its own in place)
				record ??= {
					deps: derived.deps,
					dv: dv.slice(),
					v: derived.v,
					wv: derived.wv,
					e: (flags & ERROR_VALUE) !== 0
				};
				(batch.records ??= new Map()).set(derived, record);
			}
		}
	}

	if (live && record !== undefined) {
		// the signal belongs to the batches that kept the run now. (If none did, `set_global_signal` aborts it)
		record.ac = ac;
		derived.ac = null;
	}
}

/**
 * Reuse the version of an equal value in the batch's previous run, then the global value,
 * or allocate a new one. Errors always get a new version
 * @param {Derived} derived
 * @param {Batch} batch
 * @param {any} value
 * @param {boolean} error
 */
function derived_version(derived, batch, value, error) {
	if (!async_mode_flag) return derived.wv;

	if (!error) {
		var previous = /** @type {DerivedRecord | undefined} */ (batch.get_record(derived));
		if (previous !== undefined && !previous.e && derived.equals.call(previous, value)) {
			return previous.wv;
		}

		if ((derived.f & ERROR_VALUE) === 0 && derived.equals(value)) return derived.wv;
	}

	return increment_write_version(true);
}

/**
 * Make the record a batch holds of `reaction` its global state, e.g. because the batch
 * committed, which makes its results the real-world ones (for a derived, that includes its value)
 * @param {Reaction} reaction
 * @param {BatchRecord} record
 */
export function promote_record(reaction, record) {
	reaction.deps = record.deps;
	// The global run updates its versions in place. An effect's record is dropped when it is promoted, but
	// other batches can still hold a derived's (see `keep_global_run`), so that one keeps its own
	reaction.dv = (reaction.f & DERIVED) !== 0 ? record.dv.slice() : record.dv;

	if ((reaction.f & DERIVED) !== 0) {
		var derived = /** @type {Derived} */ (reaction);

		derived.v = record.v;
		derived.wv = /** @type {number} */ (record.wv);
		derived.f = (record.e ? derived.f | ERROR_VALUE : derived.f & ~ERROR_VALUE) & ~ASSIGNED;
		update_derived_status(derived);
	}

	// the run's signal replaces the global run's (so that dropping the record doesn't abort it, see `Batch#release_records`)
	if (abort_signals_used) abort_signal(reaction.ac);
	reaction.ac = record.ac ?? null;
	record.ac = null;
}

/** @param {Reaction} reaction */
function has_batch_record(reaction) {
	for (var batch = first_batch; batch !== null; batch = batch.next) {
		if (batch.records?.has(reaction)) return true;
	}

	return false;
}

/**
 * A computed value in the committing view needn't apply to a pending batch. Only
 * use it across batches if the other batch doesn't override any of its
 * inputs, including those read through other deriveds.
 * @param {Value[] | null} deps
 * @param {Batch} batch
 * @param {boolean} [global_only] Only a global run can prove a pending record stale.
 */
export function is_shared_run(deps, batch, global_only = false) {
	var inputs = new Set(deps);
	for (const input of inputs) {
		if (batch.current.has(input) || batch.folded.some((b) => b.current.has(input))) return false;
		if ((input.f & DERIVED) !== 0) {
			const derived = /** @type {Derived} */ (input);
			const run = view_cache === null ? derived : view_cache.get(derived);
			if (global_only && run !== derived) return false;

			// For the displayed snapshot, follow the run the view actually read. A
			// reconnected dependency may not be cached, so check all its edges then.
			const reads = run && 'deps' in run ? run.deps : derived.edges;
			for (const dep of reads ?? []) inputs.add(dep);
		}
	}
	return true;
}

/**
 * Keep the global run, the displayed run and any runs still held by other batches.
 * @param {Reaction} reaction
 * @param {Batch} releasing The batch committing or discarding its records.
 */
export function prune_edges(reaction, releasing) {
	var { edges, deps } = reaction;
	if (edges === deps || edges === null) return;

	var displayed = (reaction.f & DERIVED) !== 0 && unpruned.get(/** @type {Derived} */ (reaction));
	var needed = displayed && displayed !== deps ? new Set([...(deps ?? []), ...displayed]) : null;
	for (let batch = first_batch; batch !== null; batch = batch.next) {
		const record = batch.records?.get(reaction);
		if (!record) continue;
		if ((reaction.f & DERIVED) === 0) return;

		// Drop cached runs invalidated by a committed write or a derived it changed.
		const stale =
			!releasing.is_fork &&
			!batch.is_fork &&
			!record.ac &&
			record.deps?.some((dep, i) => {
				if (batch.current.has(dep)) return false;
				const value = releasing.current.get(dep);
				if (value) return value.wv !== record.dv[i];

				const run = view_cache?.get(/** @type {Derived} */ (dep));
				return run === dep && run.wv !== record.dv[i] && is_shared_run(run.deps, batch, true);
			});
		if (stale) {
			batch.records?.delete(reaction);
		} else if (record.deps !== deps && record.deps !== null) {
			needed ??= new Set(deps);
			for (const dep of record.deps) needed.add(dep);
		}
	}

	// Publish the pruned edges first. If a dependency reversed direction, disconnecting
	// its last reader can recurse back here and must not follow the removed edge again.
	var length = deps?.length ?? 0;
	reaction.edges = needed && needed.size > length ? Array.from(needed) : deps;

	// Usually `deps` is a prefix of `edges`, so there's no need to build a set.
	for (var i = 0; i < edges.length; i++) {
		var dep = edges[i];
		if (dep === deps?.[i]) continue;
		if (i < length) needed ??= new Set(deps);
		if (!needed?.has(dep)) remove_reaction(reaction, dep, releasing.is_fork);
	}
}

/**
 * Connect a reaction outside its normal dependency update, without duplicating subscriptions
 * @param {Value} signal
 * @param {Reaction} reaction
 * @param {Value[]} [edges] Previously connected edges, so we can search the shorter list
 */
function add_reaction(signal, reaction, edges) {
	var reactions = (signal.reactions ??= []);
	var connected =
		edges && edges.length < reactions.length
			? includes.call(edges, signal)
			: includes.call(reactions, reaction);
	if (!connected) reactions.push(reaction);
}

/** @param {Derived} derived */
function connect(derived) {
	derived.f |= CONNECTED;
	if (async_mode_flag && view_batch?.is_fork) derived.f |= FORK_CONNECTED;
}

/**
 * @template V
 * @param {Reaction} signal
 * @param {Value<V>} dependency
 * @param {boolean} [in_fork]
 * @returns {void}
 */
function remove_reaction(signal, dependency, in_fork = view_batch?.is_fork) {
	let reactions = dependency.reactions;
	if (reactions !== null) {
		var new_length = reactions.length - 1;
		var index = reactions[new_length] === signal ? new_length : index_of.call(reactions, signal);
		if (index !== -1) {
			if (new_length === 0) {
				reactions = dependency.reactions = null;
			} else {
				// Swap with last element and then remove.
				reactions[index] = reactions[new_length];
				reactions.pop();

				// A fork may be the only thing keeping a real connection alive now.
				// When it lets go we must still clean up the real reader's run.
				if (async_mode_flag && !in_fork) dependency.f &= ~FORK_CONNECTED;
			}
		}
	}

	// If the derived has no reactions, then we can disconnect it from the graph,
	// allowing it to either reconnect in the future, or be GC'd by the VM.
	if (
		reactions === null &&
		(dependency.f & DERIVED) !== 0 &&
		// Destroying a child effect while updating a parent effect can cause a dependency to appear
		// to be unused, when in fact it is used by the currently-updating parent. Checking `new_deps`
		// allows us to skip the expensive work of disconnecting and immediately reconnecting it
		(new_deps === null || !includes.call(new_deps, dependency))
	) {
		var derived = /** @type {Derived} */ (dependency);

		var speculative = async_mode_flag && in_fork && (derived.f & FORK_CONNECTED) !== 0;

		if ((derived.f & CONNECTED) !== 0) {
			derived.f &= ~(CONNECTED | FORK_CONNECTED);

			// A real run can outlive its last reader until discard breaks a cycle.
			// Its displayed dependencies were real connections too, unlike any
			// extra edges held by the fork. Pass that on as we disconnect them.
			if (async_mode_flag && in_fork && !speculative) {
				var displayed = unpruned.has(derived) ? unpruned.get(derived) : derived.deps;
				for (const dep of displayed ?? []) dep.f &= ~FORK_CONNECTED;
			}

			if (async_mode_flag && unpruned.size) unpruned.delete(derived);

			// `mark` no longer reaches the derived, so nothing would remove its view from the cache when it becomes stale
			view_cache?.delete(derived);
		}

		// In a fork it's possible that a derived is executed and gets reactions, then commits, but is
		// never re-executed. This is possible when the derived is only executed once in the context
		// of a new branch which happens before fork.commit() runs. In this case, the derived still has
		// UNINITIALIZED as its value, and then when it's losing its reactions we need to ensure it stays
		// DIRTY so it is reexecuted once someone wants its value again.
		if (derived.v !== UNINITIALIZED) {
			update_derived_status(derived);
		}

		// Undoing a speculative connection must not abort work already live outside the
		// graph. The discarded run itself is aborted by `Batch#release_records`.
		if (abort_signals_used && !speculative && abort_all(derived)) {
			// Disconnected ancestors may have been checked before this run was aborted.
			invalidate_derived_checks();
			// ensure it reruns right away next time instead of potentially returning a rejected promise as its value —
			// in the real world, and in every batch's view (which would otherwise reuse its record of the derived)
			set_signal_status(derived, DIRTY);
			derived.dv = null;
			for (var b = first_batch; b !== null; b = b.next) b.records?.delete(derived);
			view_cache?.delete(derived);
		}

		// freeze any effects inside this derived
		freeze_derived_effects(derived);

		// Disconnect any reactions owned by this reaction
		remove_reactions(derived, in_fork);
	}
}

/**
 * @param {Reaction} signal
 * @param {boolean} [in_fork]
 * @returns {void}
 */
export function remove_reactions(signal, in_fork) {
	var dependencies = signal.edges;
	if (dependencies === null) return;

	for (var i = 0; i < dependencies.length; i++) {
		remove_reaction(signal, dependencies[i], in_fork);
	}
}

/**
 * @param {Effect} effect
 * @returns {void}
 */
export function update_effect(effect) {
	var flags = effect.f;

	if ((flags & DESTROYED) !== 0) {
		return;
	}

	set_signal_status(effect, 0);

	var previous_effect = active_effect;

	active_effect = effect;

	var previous_renderer = custom_renderers_flag ? push_renderer(effect.r) : null;

	if (DEV) {
		var previous_component_fn = dev_current_component_function;
		set_dev_current_component_function(effect.component_function);
		var previous_stack = /** @type {any} */ (dev_stack);
		// only block effects have a dev stack, keep the current one otherwise
		set_dev_stack(effect.dev_stack ?? dev_stack);
	}

	try {
		if ((flags & (BLOCK_EFFECT | MANAGED_EFFECT)) !== 0) {
			destroy_block_effect_children(effect);
		} else {
			destroy_effect_children(effect);
		}

		execute_effect_teardown(effect);

		// A teardown may have destroyed this effect or one of its ancestors.
		if ((effect.f & DESTROYED) !== 0) return;

		var teardown = update_reaction(effect);
		effect.teardown = typeof teardown === 'function' ? teardown : null;

		// Whether an effect is dirty is determined by the exact versions of its dependencies (see
		// `update_dependencies`) — this only marks when it last ran, which `$inspect.trace` uses.
		// Branch and root effects reuse `wv` as a traversal stamp (see `Batch.#resolve`).
		if ((flags & (BRANCH_EFFECT | ROOT_EFFECT)) === 0) {
			effect.wv = write_version;
		}

		// In DEV, increment versions of any sources that were written to during the effect,
		// so that they are correctly marked as dirty when the effect re-runs
		if (DEV && tracing_mode_flag && (effect.f & DIRTY) !== 0 && effect.edges !== null) {
			for (var dep of effect.edges) {
				if (dep.set_during_effect) {
					dep.wv = increment_write_version();
					dep.set_during_effect = false;
				}
			}
		}
	} finally {
		active_effect = previous_effect;

		if (custom_renderers_flag) pop_renderer(previous_renderer);

		if (DEV) {
			set_dev_current_component_function(previous_component_fn);
			set_dev_stack(previous_stack);
		}
	}
}

/**
 * Returns a promise that resolves once any pending state changes have been applied.
 * @returns {Promise<void>}
 */
export async function tick() {
	if (async_mode_flag) {
		return new Promise((f) => {
			// Race them against each other - in almost all cases requestAnimationFrame will fire first,
			// but e.g. in case the window is not focused or a view transition happens, requestAnimationFrame
			// will be delayed and setTimeout helps us resolve fast enough in that case.
			// Custom renderers can run where `requestAnimationFrame` doesn't exist (e.g. Node with
			// the `svelte-custom-renderer` condition), in which case `setTimeout` alone is enough
			if (typeof requestAnimationFrame === 'function') {
				requestAnimationFrame(() => f());
			}
			setTimeout(() => f());
		});
	}

	await Promise.resolve();

	// By calling flushSync we guarantee that any pending state changes are applied after one tick.
	// TODO look into whether we can make flushing subsequent updates synchronously in the future.
	flushSync();
}

/**
 * Returns a promise that resolves once any state changes, and asynchronous work resulting from them,
 * have resolved and the DOM has been updated
 * @returns {Promise<void>}
 * @since 5.36
 */
export function settled() {
	return Batch.ensure().settled();
}

/**
 * @template V
 * @param {Value<V>} signal
 * @returns {V}
 */
export function get(signal) {
	var flags = signal.f;
	var is_derived = (flags & DERIVED) !== 0;
	var should_connect = false;

	captured_signals?.add(signal);

	/** The reaction that reads `signal` after an `await`, if any */
	var late_reader = null;
	var tracked = false;

	// Register the dependency on the current reaction signal.
	if (active_reaction !== null && !untracking) {
		// if we're in a derived that is being read inside an _async_ derived,
		// it's possible that the effect was already destroyed. In this case,
		// we don't add the dependency, because that would create a memory leak
		var destroyed = active_effect !== null && (active_effect.f & DESTROYED) !== 0;

		if (!destroyed && (current_sources === null || !current_sources.has(signal))) {
			// Only connect deriveds when this read is recorded by a connected reaction.
			should_connect =
				is_derived && (signal.f & CONNECTED) === 0 && (active_reaction.f & CONNECTED) !== 0;

			var deps = active_reaction.deps;

			if ((active_reaction.f & REACTION_IS_UPDATING) !== 0) {
				// we're in the effect init/update cycle
				if (signal.rv < read_start) {
					if (read_start !== 1) read_stack.push(signal.rv);
					signal.rv = read_end++;

					// Reuse the prefix we read in the same order as the last run.
					if (new_deps !== null) {
						new_deps.push(signal);
					} else if (deps === null || deps[signal.rv - read_start] !== signal) {
						new_deps = [signal];
					}
				}

				tracked = true;
			} else {
				late_reader = active_reaction;

				// Late reads add an edge immediately, even if evaluating the value throws.
				var edges = active_reaction.edges;
				if (edges === null || !includes.call(edges, signal)) {
					active_reaction.edges = edges === null ? [signal] : [...edges, signal];
				}

				add_reaction(signal, active_reaction);
			}
		}
	}

	if (DEV) {
		if (
			!untracking &&
			// By checking that no batch is active we filter out false positives.
			// reactivity_loss_tracker is only reset after a microtask, so if a flush happens
			// before that, we get warnings for things we shouldn't warn on.
			view_batch === null &&
			reactivity_loss_tracker &&
			!reactivity_loss_tracker.warned &&
			// Another reaction can run before the tracker is cleared (e.g. an eager effect).
			// Reads tracked by that reaction aren't lost dependencies of the async expression.
			(active_reaction === null || (active_reaction.f & REACTION_IS_UPDATING) === 0) &&
			(reactivity_loss_tracker.effect.f & REACTION_IS_UPDATING) === 0 &&
			!reactivity_loss_tracker.effect_deps.has(signal)
		) {
			reactivity_loss_tracker.warned = true;

			w.await_reactivity_loss(/** @type {string} */ (signal.label));

			var trace = get_error('traced at');
			// eslint-disable-next-line no-console
			if (trace) console.warn(trace);
		}

		recent_async_deriveds.delete(signal);

		if (
			tracing_mode_flag &&
			!untracking &&
			tracing_expressions !== null &&
			active_reaction !== null &&
			tracing_expressions.reaction === active_reaction
		) {
			// Used when mapping state between special blocks like `each`
			if (signal.trace) {
				signal.trace();
			} else {
				trace = get_error('traced at');

				if (trace) {
					var entry = tracing_expressions.entries.get(signal);

					if (entry === undefined) {
						entry = { traces: [] };
						tracing_expressions.entries.set(signal, entry);
					}

					var last = entry.traces[entry.traces.length - 1];

					// traces can be duplicated, e.g. by `snapshot` invoking both
					// both `getOwnPropertyDescriptor` and `get` traps at once
					if (trace.stack !== last?.stack) {
						entry.traces.push(trace);
					}
				}
			}
		}
	}

	if (is_destroying_effect && !is_eager) {
		// teardowns have their own view of the world; nothing read here is recorded
		var held = teardown_view(signal);

		if (held !== undefined) {
			if (held.e) throw held.v;
			return held.v;
		}
	}

	/**
	 * The value (and version) as the active view of the world sees it, if it differs from the real
	 * world — for a derived, this is the derived itself if its global state applies (see `get_view`)
	 * @type {{ v: any, wv: number, e?: boolean } | undefined}
	 */
	var view;

	if (is_derived) {
		var derived = /** @type {Derived} */ (signal);

		// A first run that threw can already have edges that need reconnecting.
		var is_new = (flags & REACTION_RAN) === 0 && derived.edges === null;

		if (should_connect) {
			// set the flag before the derived is (re)evaluated, so that
			// it is added as a reaction to its dependencies
			connect(derived);
		}

		if ((flags & CONNECTED) === 0 && !is_new) {
			// Untracked reads and reads that reconnect the graph check disconnected deriveds, which aren't marked
			// clean once checked: deduplicate them, so that they aren't checked once per path (see `derived_checks`).
			// A derived that was connected before the read only reads connected deriveds, so reads of connected
			// deriveds — the hot path — don't pay for this.

			// Nested reads share the counter and memo, so only the outermost read
			// manages their lifetime. Each read still needs its own `finally` to reconnect.
			var outermost = checked_deps === 0;
			if (outermost) checked_deps = 1;

			try {
				if (batch_values === null) {
					update_derived(derived);
				} else {
					view = get_view(derived);
				}
			} finally {
				if (outermost) end_derived_checks();

				// Even a failed speculative read records the dependency. Don't leave
				// it marked CONNECTED without actually restoring its subscriptions.
				if (should_connect) {
					unfreeze_derived_effects(derived);
					reconnect(derived);
				}
			}
		} else if (batch_values === null) {
			update_derived(derived);
		} else {
			view = get_view(derived);
		}

		if (view !== undefined && tracked) {
			var index = signal.rv - read_start;
			// Leave room for preceding sources without a sparse write to an empty array.
			// oxlint-disable-next-line unicorn/no-new-array
			var versions = (view_read_versions ??= new Array(index + 1));
			var seen = versions[index];

			// A run that saw two different versions can't be current in any view.
			if (seen === undefined) versions[index] = view.wv;
			else if (seen !== view.wv) versions[index] = -1;
		}
	} else if (batch_values !== null) {
		view = batch_values.get(signal);
	}

	if (late_reader !== null) {
		record_late_read(late_reader, signal, view === undefined ? signal.wv : view.wv);
	}

	if (view !== undefined && view !== signal) {
		if (view.e) throw view.v;
		return view.v;
	}

	if ((signal.f & ERROR_VALUE) !== 0) {
		throw signal.v;
	}

	return signal.v;
}

/**
 * Record that `reaction` read `signal` (with the given version) after an `await`, i.e. after
 * its run — as part of the record of that run
 * @param {Reaction} reaction
 * @param {Value} signal
 * @param {number} version
 */
function record_late_read(reaction, signal, version) {
	var run = run_of(reaction);
	var deps = run.deps;

	if (run.dv !== null && (deps === null || !includes.call(deps, signal))) {
		run.deps = deps === null ? [signal] : [...deps, signal];
		run.dv.push(version);
	}
}

/**
 * (Re)connect a disconnected derived, so that it is notified
 * of changes in `mark_reactions`
 * @param {Derived} derived
 */
function reconnect(derived) {
	if ((derived.f & CONNECTED) === 0) connect(derived);

	if (derived.edges === null) return;

	// A tracked read can reuse a private run computed while disconnected, bypassing
	// `update_record`. Nested runs checked before reconnection aren't cached yet.
	if (view_cache !== null && derived.edges !== derived.deps && !unpruned.has(derived)) {
		const run = view_cache.get(derived);
		unpruned.set(derived, run && 'deps' in run ? run.deps : derived.edges);
	}

	for (const dep of derived.edges) {
		add_reaction(dep, derived);

		if ((dep.f & DERIVED) !== 0 && (dep.f & CONNECTED) === 0) {
			unfreeze_derived_effects(/** @type {Derived} */ (dep));
			reconnect(/** @type {Derived} */ (dep));
		}
	}
}

/**
 * Only the teardown sees this run. Its value can't be more recent than what it read.
 * @param {Value[] | null} deps
 * @param {number} length
 * @param {number} flags
 * @param {any} value
 * @param {boolean} error
 */
function store_teardown_run(deps, length, flags, value, error) {
	var wv = 0;
	var skipped_deps = get_skipped_deps();

	for (var i = 0; i < length; i++) {
		var dep =
			i < skipped_deps
				? /** @type {Value[]} */ (deps)[i]
				: /** @type {Value[]} */ (new_deps)[i - skipped_deps];

		wv = Math.max(wv, teardown_version_of(dep));
	}

	// TODO: the run's signal (if any) is never aborted — should we abort when the teardown's view of the
	// world is done with the run?
	teardown_run = {
		v: value,
		wv,
		e: error,
		assigned: (flags & ASSIGNED) !== 0
	};
}

/**
 * The value of `signal` in the view of the world of the running teardown, if it differs from the active one:
 * teardowns revert the writes that caused them, apart from their own (see `TeardownContext`). Deriveds always
 * get one, since their runs in a teardown only belong to it, and it is cached until the view changes:
 * - a value written to the derived, while none of its dependencies is written after it (like in `get_view`)
 * - its global run, if its dependencies still have the versions that run read
 * - otherwise a new run (see `update_dependencies`), which keeps the version of the value it replaces if equal
 * @param {Value} signal
 * @returns {BatchValue | undefined}
 */
function teardown_view(signal) {
	var written =
		signal.wv > teardown_version ? undefined : teardown_context?.reverted_values.get(signal);

	if ((signal.f & DERIVED) === 0) return written;

	var derived = /** @type {Derived} */ (signal);
	var cache = ((teardown_context ?? push_teardown_context()).derived_cache ??= new Map());
	var record = cache.get(derived);

	if (record !== undefined) return record;

	// A value written to the derived — reverted, or the active view's — holds if it was assigned, like in `get_view`:
	// the value from before an assignment may have been computed, with values that the teardown reverts
	var held = written ?? batch_values?.get(derived);
	var assigned = held === undefined ? (derived.f & ASSIGNED) !== 0 : held.assigned;
	// (the versions its global run read, if that can apply)
	var dv = held === undefined && !assigned ? derived.dv : null;
	var deps = derived.deps ?? [];
	var holds = assigned || dv !== null;
	var length = dv?.length ?? deps.length;

	held ??= {
		v: derived.v,
		wv: derived.wv,
		e: (derived.f & ERROR_VALUE) !== 0,
		assigned: (derived.f & ASSIGNED) !== 0
	};

	for (var i = 0; holds && i < length; i++) {
		var version = teardown_version_of(deps[i]);
		holds = dv === null ? version <= held.wv : version === dv[i];
	}

	if (holds) {
		record = held;
	} else {
		execute_derived(derived);
		record = teardown_run;

		if (held.wv < record.wv && !held.e && !record.e && derived.equals.call(held, record.v)) {
			record.wv = held.wv;
		}
	}

	cache.set(derived, record);
	return record;
}

/**
 * The version of `signal` in the view of the world of the running teardown
 * @param {Value} signal
 */
function teardown_version_of(signal) {
	return (teardown_view(signal) ?? batch_values?.get(signal) ?? signal).wv;
}

/**
 * Like `get`, but checks for `undefined`. Used for `var` declarations because they can be accessed before being declared
 * @template V
 * @param {Value<V> | undefined} signal
 * @returns {V | undefined}
 */
export function safe_get(signal) {
	return signal && get(signal);
}

/**
 * When used inside a [`$derived`](https://svelte.dev/docs/svelte/$derived) or [`$effect`](https://svelte.dev/docs/svelte/$effect),
 * any state read inside `fn` will not be treated as a dependency.
 *
 * ```ts
 * $effect(() => {
 *   // this will run when `data` changes, but not when `time` changes
 *   save(data, {
 *     timestamp: untrack(() => time)
 *   });
 * });
 * ```
 * @template T
 * @param {() => T} fn
 * @returns {T}
 */
export function untrack(fn) {
	var previous_untracking = untracking;
	try {
		untracking = true;
		return fn();
	} finally {
		untracking = previous_untracking;
	}
}

/**
 * Possibly traverse an object and read all its properties so that they're all reactive in case this is `$state`.
 * Does only check first level of an object for performance reasons (heuristic should be good for 99% of all cases).
 * @param {any} value
 * @returns {void}
 */
export function deep_read_state(value) {
	if (typeof value !== 'object' || !value || value instanceof EventTarget) {
		return;
	}

	if (STATE_SYMBOL in value) {
		deep_read(value);
	} else if (!Array.isArray(value)) {
		for (let key in value) {
			const prop = value[key];
			if (typeof prop === 'object' && prop && STATE_SYMBOL in prop) {
				deep_read(prop);
			}
		}
	}
}

/**
 * Deeply traverse an object and read all its properties
 * so that they're all reactive in case this is `$state`
 * @param {any} value
 * @param {Set<any>} visited
 * @returns {void}
 */
export function deep_read(value, visited = new Set()) {
	if (
		typeof value === 'object' &&
		value !== null &&
		// We don't want to traverse DOM elements
		!(value instanceof EventTarget) &&
		!visited.has(value)
	) {
		visited.add(value);
		// When working with a possible SvelteDate, this
		// will ensure we capture changes to it.
		if (value instanceof Date) {
			value.getTime();
		}
		for (let key in value) {
			try {
				deep_read(value[key], visited);
			} catch (e) {
				// continue
			}
		}
		const proto = get_prototype_of(value);
		if (
			proto !== Object.prototype &&
			proto !== Array.prototype &&
			proto !== Map.prototype &&
			proto !== Set.prototype &&
			proto !== Date.prototype
		) {
			const descriptors = get_descriptors(proto);
			for (let key in descriptors) {
				const get = descriptors[key].get;
				if (get) {
					try {
						get.call(value);
					} catch (e) {
						// continue
					}
				}
			}
		}
	}
}
