/** @import { BatchRecord, BatchValue, Derived, DerivedRecord, Effect, Reaction, Source, Value } from '#client' */
import { DEV } from 'esm-env';
import { get_descriptors, get_prototype_of, includes, index_of } from '../shared/utils.js';
import {
	attach_effects,
	destroy_block_effect_children,
	destroy_effect_children,
	destroy_effects,
	destroy_record_effects,
	effect_tracking,
	execute_effect_teardown,
	recorded_effect,
	recorded_effect_effects,
	recorded_effects,
	recorded_owner,
	set_recorded_effect,
	set_recorded_effects
} from './reactivity/effects.js';
import {
	DIRTY,
	MAYBE_DIRTY,
	CLEAN,
	DERIVED,
	DESTROYED,
	BRANCH_EFFECT,
	STATE_SYMBOL,
	BLOCK_EFFECT,
	ROOT_EFFECT,
	CONNECTED,
	EAGER_EFFECT,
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
	destroy_derived_effects,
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
	push_teardown_context,
	teardown_context,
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
 * and until a new dependency is accessed — we track this via `skipped_deps`
 * @type {null | Value[]}
 */
export let new_deps = null;

export let skipped_deps = 0;

/**
 * The versions of the disconnected deriveds that the current reaction's run read while a view of the world was
 * active, as `get_view` returned them. The view's cache doesn't hold disconnected deriveds, so it can't tell
 * afterwards which version the run saw (see `seen_version`), but the run itself knows. `-1` if it read different
 * versions of the same derived
 * @type {Map<Derived, number> | null}
 */
let view_read_versions = null;

/**
 * Tracks writes that the effect it's executed in doesn't listen to yet,
 * so that the dependency can be added to the effect later on if it then reads it
 * @type {null | Value[]}
 */
export let untracked_writes = null;

/** @param {null | Value[]} value */
export function set_untracked_writes(value) {
	untracked_writes = value;
}

/**
 * @type {number} Used by sources and deriveds for handling updates: every new value — whether it is
 * the real-world (i.e. latest) one, or only exists within a batch — gets a new version. Versions
 * identify values, they are only ever compared for equality (except for `$inspect.trace`).
 * Version starts from 1 so that unowned deriveds differentiate between a created effect and a run one for tracing
 **/
export let write_version = 1;

/** @type {number} Used to version each read of a source of derived to avoid duplicating dependencies inside a reaction */
let read_version = 0;

export let update_version = read_version;

/** @param {number} value */
export function set_update_version(value) {
	update_version = value;
}

/** Number of dependency checks in an outermost derived read, or 0 outside one. */
let checked_deps = 0;

/**
 * Successfully checked disconnected deriveds, valid only within that read: `null` for a check in the real world,
 * else what `get_view` resolved in the active view (which doesn't change during a read) — which the view's cache
 * can't hold, since nothing would remove it when it becomes stale. With the version it had, since it can be the
 * derived itself (its global state applies), whose run a real-world evaluation can replace
 * @type {Map<Derived, { entry: Derived | DerivedRecord | BatchValue, wv: number } | null> | null}
 */
export let derived_checks = null;

/** Explicit writes can invalidate checks even before the memo is allocated. */
export let derived_checks_version = 0;

export function invalidate_derived_checks() {
	if (checked_deps !== 0) {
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

/**
 * Remember what `get_view` resolved for a disconnected derived, unless an explicit write happened since it
 * started (`version` is the `derived_checks_version` from then), which may have invalidated what it read
 * @param {Derived} derived
 * @param {Derived | DerivedRecord | BatchValue} entry
 * @param {number} version
 */
export function set_view_check(derived, entry, version) {
	if (derived_checks !== null && version === derived_checks_version) {
		derived_checks.set(derived, { entry, wv: entry.wv });
	}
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
 */
export function is_current(deps, dv) {
	if (deps !== null) {
		// Within an outermost derived read in a batch's view, as in `is_dirty` for the real world: only pay
		// for a memo once repeated paths through the graph might be expensive (see `get_view_check`)
		if (checked_deps !== 0 && batch_values !== null) {
			checked_deps += dv.length;

			if (checked_deps > 100000) derived_checks ??= new Map();
		}

		for (var i = 0; i < dv.length; i++) {
			if (version_of(deps[i]) !== dv[i]) return false;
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
 * @param {Set<Derived | DerivedRecord | BatchValue> | null} [unchanged] runs that this walk found unchanged,
 * to avoid walking a derived that is reachable by more than one path (e.g. a diamond) once per path. Only valid
 * within one top-level call: `wv` and the view are fixed, and the walk itself doesn't write anything
 */
export function changed_since(deps, wv, unchanged = null) {
	if (deps !== null) {
		for (var i = 0; i < deps.length; i++) {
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

				if (changed_since(/** @type {DerivedRecord} */ (run).deps, wv, unchanged)) {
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
 * Determines whether a derived or effect is dirty.
 * If it is MAYBE_DIRTY (or an assigned derived) and isn't, will set the status to CLEAN.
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

	if ((flags & ASSIGNED) !== 0) {
		// A value assigned to a derived holds until one of its dependencies is written after it, which its flags
		// can't tell: writes that don't change the real world (e.g. those of a fork) mark the derived, too
		if (changed_since(reaction.deps, reaction.wv)) return true;
	} else if ((flags & DIRTY) !== 0) {
		return true;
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

			for (var i = 0, length = dv.length; i < length; i++) {
				var dependency = /** @type {Value[]} */ (deps)[i];

				update_derived(dependency);

				if (dependency.wv !== dv[i]) return true;
			}

			// A write may have invalidated dependencies we already visited. Clearing the
			// memo alone wouldn't stop this in-flight check from adding a stale result.
			if (
				checking &&
				(flags & (CONNECTED | DERIVED)) === DERIVED &&
				checks_version === derived_checks_version
			) {
				// The memo may have been allocated while checking a dependency. Disconnected
				// deriveds must stay MAYBE_DIRTY, but need not be checked once per path.
				derived_checks?.set(/** @type {Derived} */ (reaction), null);
			}
		} else if (!is_current(deps, dv)) {
			return true;
		}
	}

	if ((flags & CONNECTED) !== 0) {
		set_signal_status(reaction, CLEAN);
	}

	return false;
}

/**
 * @param {Value} signal
 * @param {Effect} effect
 * @param {boolean} [root]
 */
function schedule_possible_effect_self_invalidation(signal, effect, root = true) {
	var reactions = signal.reactions;
	if (reactions === null) return;

	if (!async_mode_flag && current_sources !== null && current_sources.has(signal)) {
		return;
	}

	for (var i = 0; i < reactions.length; i++) {
		var reaction = reactions[i];

		if ((reaction.f & DERIVED) !== 0) {
			schedule_possible_effect_self_invalidation(/** @type {Derived} */ (reaction), effect, false);
		} else if (effect === reaction) {
			/** @type {Batch} */ (current_batch).schedule(
				/** @type {Effect} */ (reaction),
				root ? DIRTY : MAYBE_DIRTY
			);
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
	if (!record) return;

	var has_ac = abort_signals_used && record.ac;
	var has_effects = async_mode_flag && (record.effects != null || record.teardown != null);
	if (!has_ac && !has_effects) return;

	for (var b = first_batch; b !== null; b = b.next) {
		if (
			b.records?.get(reaction) === record &&
			!(rerun && (b === view_batch || supersedes(current_batch, b)))
		) {
			return;
		}
	}

	if (has_ac) {
		abort_signal(record.ac);
		record.ac = null;
	}

	if (has_effects) {
		destroy_record_effects(record, /** @type {Effect | Derived} */ (reaction));
	}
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
	if (is_derived && is_destroying_effect) return;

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
	var previous_skipped_deps = skipped_deps;
	var previous_view_read_versions = view_read_versions;
	var previous_untracked_writes = untracked_writes;
	var previous_reaction = active_reaction;
	var previous_sources = current_sources;
	var previous_component_context = component_context;
	var previous_untracking = untracking;
	var previous_update_version = update_version;

	var flags = reaction.f;

	new_deps = /** @type {null | Value[]} */ (null);
	skipped_deps = 0;
	view_read_versions = null;
	untracked_writes = null;
	active_reaction = (flags & (BRANCH_EFFECT | ROOT_EFFECT)) === 0 ? reaction : null;

	current_sources = null;
	set_component_context(reaction.ctx);
	untracking = false;
	update_version = ++read_version;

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
			is_runes() &&
			untracked_writes !== null &&
			!untracking &&
			// bail out if the effect didn't read anything
			(new_deps !== null || skipped_deps > 0) &&
			(reaction.f & (DERIVED | MAYBE_DIRTY | DIRTY)) === 0
		) {
			for (var i = 0; i < /** @type {Source[]} */ (untracked_writes).length; i++) {
				schedule_possible_effect_self_invalidation(
					untracked_writes[i],
					/** @type {Effect} */ (reaction)
				);
			}
		}

		// If we are returning to an previous reaction then
		// we need to increment the read version to ensure that
		// any dependencies in this reaction aren't marked with
		// the same version
		if (previous_reaction !== null && previous_reaction !== reaction) {
			read_version++;

			// update the `rv` of the previous reaction's deps — both existing and new —
			// so that they are not added again
			if (previous_reaction.deps !== null) {
				for (let i = 0; i < previous_skipped_deps; i += 1) {
					previous_reaction.deps[i].rv = read_version;
				}
			}

			if (previous_deps !== null) {
				for (const dep of previous_deps) {
					dep.rv = read_version;
				}
			}

			if (untracked_writes !== null) {
				if (previous_untracked_writes === null) {
					previous_untracked_writes = untracked_writes;
				} else {
					previous_untracked_writes.push(.../** @type {Source[]} */ (untracked_writes));
				}
			}
		}

		return result;
	} catch (error) {
		var value = error;

		try {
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
						current_batch.merge_requests.add(target);
					}
				}
			});
		}

		reaction.f ^= REACTION_IS_UPDATING;
		new_deps = previous_deps;
		skipped_deps = previous_skipped_deps;
		view_read_versions = previous_view_read_versions;
		untracked_writes = previous_untracked_writes;
		active_reaction = previous_reaction;
		current_sources = previous_sources;
		set_component_context(previous_component_context);
		untracking = previous_untracking;
		update_version = previous_update_version;
		abort_controller = previous_abort_controller;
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
	var length = skipped_deps + (new_deps === null ? 0 : new_deps.length);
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

	if ((flags & DERIVED) !== 0 && is_destroying_effect) {
		// The run belongs to the teardown's view of the world (see `teardown_view`).
		// Its value can't be more recent than what it read
		var wv = 0;

		for (var j = 0; j < length; j++) {
			var dep =
				j < skipped_deps
					? /** @type {Value[]} */ (deps)[j]
					: /** @type {Value[]} */ (new_deps)[j - skipped_deps];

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
		recorded_effects === null &&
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

	// A derived that has another version in the view than in the real world — because the view undoes an
	// assignment to it, or it was assigned in a fork — never runs for the real world (see `get_view`)
	if (batch_values !== null && (flags & DERIVED) !== 0) {
		var written = batch_values.get(/** @type {Derived} */ (reaction));

		if (written !== undefined && written.wv !== /** @type {Derived} */ (reaction).wv) {
			should_record = true;
		}
	}

	var deps = reaction.deps;
	var read = deps;
	if (new_deps !== null || skipped_deps !== deps?.length) {
		read =
			skipped_deps === 0
				? new_deps
				: /** @type {Value[]} */ (deps).slice(0, skipped_deps).concat(new_deps ?? []);
	}

	// A global run in the real world updates the versions in place. Anything else needs a new array:
	// a record must not share it with the global state, and a derived's run can turn out to belong
	// to the batch halfway through the loop
	var dv = !should_record && batch_values === null && reaction.dv !== null ? reaction.dv : [];

	for (var i = 0; i < length; i++) {
		var dep = /** @type {Value[]} */ (read)[i];
		dv[i] = seen_version(dep);

		// Within a batch's view, a derived's run belongs to the batch unless everything it read is the latest
		// value: the version it saw is the real-world one, and — for a derived — that one is up to date
		if (
			batch_values !== null &&
			(flags & DERIVED) !== 0 &&
			(dv[i] !== dep.wv || (dep.f & (DERIVED | CLEAN)) === DERIVED)
		) {
			should_record = true;
		}
	}

	if (dv.length !== length) dv.length = length;

	if (!should_record && batch_values !== null && (flags & DERIVED) !== 0) {
		keep_global_run(/** @type {Derived} */ (reaction), flags);
	}

	// The edges — `reaction.edges`, and `reaction` in the `reactions` of each of them — must cover what every
	// live run of the reaction read (its global run, and the records batches hold of it), so that a change to
	// any of those values reaches it. A batch-local run only adds edges; a global run replaces the previous
	// global dependencies, retaining those that batches still need. Their order is independent of the run's reads
	var keep = should_record || has_batch_record(reaction);
	var tracking = effect_tracking() && (reaction.f & CONNECTED) !== 0;
	var edges = reaction.edges;
	var prev_record = should_record ? view_batch?.records?.get(reaction) : undefined;

	if (should_record && edges !== null && prev_record === undefined) {
		if (new_deps !== null) {
			// the edges may be a run's `deps` as well, see `update_dependencies`
			reaction.edges = edges = edges.slice();
			for (dep of new_deps) {
				if (!includes.call(edges, dep)) {
					edges.push(dep);
					if (tracking) (dep.reactions ??= []).push(reaction);
				}
			}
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
		// The edges can include some that were retained for runs no batch holds anymore:
		// only those that this run, the global run, or a record that another batch holds read remain
		var added = new Set(read);
		if (should_record && deps !== null) {
			for (dep of deps) added.add(dep);
		}
		if (keep) {
			for (var b = first_batch; b !== null; b = b.next) {
				if (should_record && b === view_batch) continue;
				for (dep of b.records?.get(reaction)?.deps ?? []) added.add(dep);
			}
		}

		var next = keep ? Array.from(added) : read;

		for (dep of edges ?? []) {
			if (!added.delete(dep)) remove_reaction(reaction, dep);
		}

		if (tracking) {
			for (dep of added) (dep.reactions ??= []).push(reaction);
		}

		reaction.edges = next;
	}

	if (should_record) {
		var batch = /** @type {Batch} */ (view_batch);
		var effects =
			async_mode_flag && recorded_effects !== null && recorded_effects.length > 0
				? recorded_effects
				: null;
		if (async_mode_flag) set_recorded_effects(null);

		(batch.records ??= new Map()).set(
			reaction,
			(flags & DERIVED) !== 0
				? {
						deps: read,
						dv,
						v: value,
						e: error,
						wv: derived_version(/** @type {Derived} */ (reaction), batch, value, error),
						ac: abort_controller,
						effects
					}
				: { deps: read, dv, ac: abort_controller, effects }
		);
	} else {
		reaction.deps = read;
		reaction.dv = dv;
		if (abort_signals_used && (reaction.ac || abort_controller)) set_global_signal(reaction);

		if ((flags & DERIVED) !== 0) {
			var derived = /** @type {Derived} */ (reaction);

			if (async_mode_flag && recorded_effects !== null) {
				destroy_derived_effects(derived);

				if (recorded_effects.length > 0) {
					derived.effects = recorded_effects;
				}

				set_recorded_effects(null);
			}

			set_derived_value(derived, value, error);

			// A record of the derived in the active batch is outdated now. (Effects never have one at this point:
			// their runs only become global outside of processing, on their first run, or once the batch commits,
			// whose records are promoted by then)
			var stale = view_batch?.records?.get(reaction);
			if (stale !== undefined) {
				view_batch?.records?.delete(reaction);
				abort_record(reaction, stale);
			}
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
 * The version of `signal` that the current run saw. Recording it never evaluates anything. A derived that
 * isn't in the view's cache anymore was invalidated by a write during the run — the run then doesn't count
 * as having seen its current version, just like in the real world, where a derived that changes during the
 * run gets a new version only once it is evaluated again. A derived that was disconnected when the run read
 * it can't be cached: the run remembers the version it read instead (see `view_read_versions`)
 * @param {Value} signal
 */
function seen_version(signal) {
	if (batch_values === null) return signal.wv;

	if ((signal.f & DERIVED) !== 0) {
		var cache = /** @type {Map<Derived, Derived | DerivedRecord | BatchValue>} */ (view_cache);
		var cached = cache.get(/** @type {Derived} */ (signal));
		if (cached !== undefined) return cached.wv;

		// the version the run read, if the derived was disconnected then: if a write invalidated it
		// since, it gets a new version when it's evaluated again, and the run is stale
		return view_read_versions?.get(/** @type {Derived} */ (signal)) ?? -1;
	}

	return (batch_values.get(signal) ?? signal).wv;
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

		if (async_mode_flag) {
			destroy_derived_effects(derived);

			if (record.effects != null) {
				derived.effects = record.effects;
				record.effects = null;
				if (derived.parent !== null) {
					attach_effects(derived.effects, derived.parent);
				}
			}
		}

		derived.v = record.v;
		derived.wv = /** @type {number} */ (record.wv);
		derived.f = (record.e ? derived.f | ERROR_VALUE : derived.f & ~ERROR_VALUE) & ~ASSIGNED;
		update_derived_status(derived);
	} else if (async_mode_flag) {
		var effect = /** @type {Effect} */ (reaction);

		clear_effect_run(effect);
		effect.teardown = record.teardown ?? null;
		record.teardown = null;

		if (record.effects != null) {
			attach_effects(record.effects, effect, null);
			record.effects = null;
		}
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
 * Remove the edges of an effect that only runs no batch holds anymore needed (because the batch committed and
 * its record was promoted, or because it was dropped), once no batch holds a record of it, so that its edges are
 * what its global run read again. `update_record` only prunes edges in global runs,
 * which block and async effects hardly ever have: they run in batches.
 * (Not for deriveds: their edges also notify the reactions that read the value of a record that was dropped. They
 * are pruned by their next global run)
 * @param {Reaction} effect
 */
export function prune_edges(effect) {
	var edges = effect.edges;
	var deps = effect.deps;

	if (edges === deps || has_batch_record(effect)) return;

	// (the edges are a superset of `deps`, so nothing needs to be connected)
	for (var dep of /** @type {Value[]} */ (edges)) {
		if (deps === null || !includes.call(deps, dep)) remove_reaction(effect, dep);
	}

	effect.edges = deps;
}

/**
 * Connect a reaction outside its normal dependency update, without duplicating subscriptions
 * @param {Value} signal
 * @param {Reaction} reaction
 */
function add_reaction(signal, reaction) {
	var reactions = (signal.reactions ??= []);
	if (!includes.call(reactions, reaction)) reactions.push(reaction);
}

/**
 * @template V
 * @param {Reaction} signal
 * @param {Value<V>} dependency
 * @returns {void}
 */
function remove_reaction(signal, dependency) {
	let reactions = dependency.reactions;
	if (reactions !== null) {
		var index = index_of.call(reactions, signal);
		if (index !== -1) {
			var new_length = reactions.length - 1;
			if (new_length === 0) {
				reactions = dependency.reactions = null;
			} else {
				// Swap with last element and then remove.
				reactions[index] = reactions[new_length];
				reactions.pop();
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

		if ((derived.f & CONNECTED) !== 0) {
			derived.f ^= CONNECTED;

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

		// Call abort controller, noone's listening to this derived anymore: no live run of any reaction, in any batch,
		// read it (the edges cover them all, see `Reaction#edges`). That includes the runs of it that batches hold
		if (abort_signals_used && abort_all(derived)) {
			// Disconnected ancestors may have been checked before this run was aborted.
			invalidate_derived_checks();
			// ensure it reruns right away next time instead of potentially returning a rejected promise as its value —
			// in the real world, and in every batch's view (which would otherwise reuse its record of the derived)
			set_signal_status(derived, DIRTY);
			derived.dv = null;
			for (var b = first_batch; b !== null; b = b.next) {
				var record = b.records?.get(derived);
				if (record !== undefined) {
					b.records?.delete(derived);
					if (async_mode_flag) destroy_record_effects(record, derived);
				}
			}
			view_cache?.delete(derived);
		} else if (async_mode_flag && first_batch !== null) {
			for (b = first_batch; b !== null; b = b.next) {
				record = b.records?.get(derived);
				if (record?.effects != null) {
					invalidate_derived_checks();
					set_signal_status(derived, DIRTY);
					derived.dv = null;
					b.records?.delete(derived);
					destroy_record_effects(record, derived);
					view_cache?.delete(derived);
				}
			}
		}

		// freeze any effects inside this derived
		freeze_derived_effects(derived);

		// Disconnect any reactions owned by this reaction
		remove_reactions(derived);
	}
}

/**
 * @param {Reaction} signal
 * @returns {void}
 */
export function remove_reactions(signal) {
	var dependencies = signal.edges;
	if (dependencies === null) return;

	for (var i = 0; i < dependencies.length; i++) {
		remove_reaction(signal, dependencies[i]);
	}
}

/**
 * Destroy an effect's non-branch child effects and invoke its own teardown.
 * @param {Effect} effect
 */
function clear_effect_run(effect) {
	if ((effect.f & (BLOCK_EFFECT | MANAGED_EFFECT)) !== 0) {
		destroy_block_effect_children(effect);
	} else {
		destroy_effect_children(effect);
	}

	execute_effect_teardown(effect);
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

	set_signal_status(effect, CLEAN);

	var previous_effect = active_effect;
	var previous_recorded_effects = recorded_effects;
	var previous_recorded_owner = recorded_owner;
	var previous_recorded_effect = recorded_effect;
	var previous_recorded_effect_effects = recorded_effect_effects;
	var recorded = async_mode_flag && is_recorded_effect(flags);

	active_effect = effect;
	// EAGER_EFFECT keeps its caller's recording context so DEV-reparented children (e.g.
	// `createSubscriber` effects inside `$state.eager`) stay isolated in the parent's record.
	if (recorded) {
		/** @type {Effect[]} */
		var recording = [];
		set_recorded_effects(recording, effect);
		set_recorded_effect(effect, recording);
	} else if ((flags & EAGER_EFFECT) === 0) {
		set_recorded_effects(null, null);
		set_recorded_effect(null, null);
	}

	var previous_renderer = custom_renderers_flag ? push_renderer(effect.r) : null;

	if (DEV) {
		var previous_component_fn = dev_current_component_function;
		set_dev_current_component_function(effect.component_function);
		var previous_stack = /** @type {any} */ (dev_stack);
		// only block effects have a dev stack, keep the current one otherwise
		set_dev_stack(effect.dev_stack ?? dev_stack);
	}

	try {
		if (recorded) {
			var prev_record = view_batch?.records?.get(effect);
			if (prev_record !== undefined) {
				destroy_record_effects(prev_record, effect);
			}
		} else {
			clear_effect_run(effect);
		}

		var teardown = update_reaction(effect);
		var teardown_fn = typeof teardown === 'function' ? teardown : null;

		if (recorded) {
			var next_record = view_batch?.records?.get(effect);
			if (next_record !== undefined) {
				next_record.teardown = teardown_fn;
			}
		} else {
			effect.teardown = teardown_fn;
		}

		// Whether an effect is dirty is determined by the exact versions of its dependencies (see
		// `update_dependencies`) — this only marks when it last ran, which `$inspect.trace` uses
		effect.wv = write_version;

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
		if (recorded && recorded_effects !== null) {
			destroy_effects(recorded_effects);
		}

		set_recorded_effects(previous_recorded_effects, previous_recorded_owner);
		set_recorded_effect(previous_recorded_effect, previous_recorded_effect_effects);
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

	captured_signals?.add(signal);

	/** The reaction that reads `signal` after an `await`, if any */
	var late_reader = null;

	// Register the dependency on the current reaction signal.
	if (active_reaction !== null && !untracking) {
		// if we're in a derived that is being read inside an _async_ derived,
		// it's possible that the effect was already destroyed. In this case,
		// we don't add the dependency, because that would create a memory leak
		var destroyed = active_effect !== null && (active_effect.f & DESTROYED) !== 0;

		if (!destroyed && (current_sources === null || !current_sources.has(signal))) {
			var deps = active_reaction.deps;

			if ((active_reaction.f & REACTION_IS_UPDATING) !== 0) {
				// we're in the effect init/update cycle
				if (signal.rv < read_version) {
					signal.rv = read_version;

					// If the signal is accessing the same dependencies in the same
					// order as it did last time, increment `skipped_deps`
					// rather than updating `new_deps`, which creates GC cost
					if (new_deps === null && deps !== null && deps[skipped_deps] === signal) {
						skipped_deps++;
					} else if (new_deps === null) {
						new_deps = [signal];
					} else {
						new_deps.push(signal);
					}
				}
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

	if (is_destroying_effect) {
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

		// connect disconnected deriveds when reading them inside a connected reaction
		var should_connect =
			(derived.f & CONNECTED) === 0 &&
			!untracking &&
			active_reaction !== null &&
			(active_reaction.f & CONNECTED) !== 0;

		var is_new = (derived.f & REACTION_RAN) === 0;

		if (should_connect) {
			// set the flag before the derived is (re)evaluated, so that
			// it is added as a reaction to its dependencies
			derived.f |= CONNECTED;
		}

		if ((flags & CONNECTED) === 0 && !is_new && checked_deps === 0) {
			// Untracked reads and reads that reconnect the graph check disconnected deriveds, which aren't marked
			// clean once checked: deduplicate them, so that they aren't checked once per path (see `derived_checks`).
			// A derived that was connected before the read only reads connected deriveds, so reads of connected
			// deriveds — the hot path — don't pay for this
			checked_deps = 1;

			try {
				if (batch_values === null) {
					update_derived(derived);
				} else {
					view = get_view(derived);
				}
			} finally {
				end_derived_checks();
			}
		} else if (batch_values === null) {
			update_derived(derived);
		} else {
			view = get_view(derived);
		}

		// the view doesn't cache a disconnected derived, so the run that reads it
		// remembers which version it saw (see `seen_version`)
		if (
			view !== undefined &&
			(derived.f & CONNECTED) === 0 &&
			active_reaction !== null &&
			!untracking &&
			(active_reaction.f & REACTION_IS_UPDATING) !== 0
		) {
			var seen = (view_read_versions ??= new Map()).get(derived);
			view_read_versions.set(derived, seen === undefined || seen === view.wv ? view.wv : -1);
		}

		if (should_connect && !is_new) {
			unfreeze_derived_effects(derived);
			reconnect(derived);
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
	derived.f |= CONNECTED;

	if (derived.edges === null) return;

	for (const dep of derived.edges) {
		add_reaction(dep, derived);

		if ((dep.f & DERIVED) !== 0 && (dep.f & CONNECTED) === 0) {
			unfreeze_derived_effects(/** @type {Derived} */ (dep));
			reconnect(/** @type {Derived} */ (dep));
		}
	}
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
	var cache = (teardown_context ?? push_teardown_context()).derived_cache;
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
