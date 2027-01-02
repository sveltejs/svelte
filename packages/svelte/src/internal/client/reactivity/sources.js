/** @import { Derived, Effect, Source, Value } from '#client' */
import { DEV } from 'esm-env';
import {
	active_reaction,
	active_effect,
	get,
	record_write,
	untrack,
	update_effect,
	current_sources,
	is_dirty,
	untracking,
	is_destroying_effect,
	push_reaction_value,
	set_active_effect
} from '../runtime.js';
import { equals, safe_equals } from './equality.js';
import {
	DERIVED,
	DIRTY,
	BRANCH_EFFECT,
	EAGER_EFFECT,
	MAYBE_DIRTY,
	BLOCK_EFFECT,
	ROOT_EFFECT,
	ASYNC,
	STATE_SYMBOL,
	ASSIGNED,
	ERROR_VALUE
} from '#client/constants';
import * as e from '../errors.js';
import { legacy_mode_flag, tracing_mode_flag } from '../../flags/index.js';
import { tag_proxy } from '../dev/tracing.js';
import { get_error } from '../../shared/dev.js';
import { component_context, is_runes } from '../context.js';
import {
	Batch,
	batch_values,
	eager_fallback,
	legacy_updates,
	in_real_world,
	teardown_write,
	source_stacks
} from './batch.js';
import { proxy, remove_onchange } from '../proxy.js';
import { execute_derived } from './deriveds.js';
import { set_signal_status } from './status.js';

/** @type {Set<Effect>} */
export let eager_effects = new Set();

/**
 * @param {Set<any>} v
 */
export function set_eager_effects(v) {
	eager_effects = v;
}

export let eager_effects_deferred = 0;

export function defer_eager_effects() {
	eager_effects_deferred++;
}

export function flush_deferred_eager_effects() {
	if (--eager_effects_deferred === 0 && eager_effects.size > 0) {
		flush_eager_effects();
	}
}

/**
 * @template V
 * @param {V} v
 * @param {Error | null} [stack]
 * @returns {Source<V>}
 */
export function source(v, stack) {
	/** @type {Source<V>} */
	var signal = {
		f: 0,
		v,
		reactions: null,
		equals,
		rv: 0,
		wv: 0
	};

	if (DEV && tracing_mode_flag) {
		signal.created = stack ?? get_error('created at');
		signal.updated = null;
		signal.set_during_effect = false;
		signal.trace = null;
	}

	return signal;
}

/**
 * @template V
 * @param {V} v
 * @param {Error | null} [stack]
 */
/*#__NO_SIDE_EFFECTS__*/
export function state(v, stack) {
	const s = source(v, stack);

	push_reaction_value(s);

	return s;
}

/**
 * @template V
 * @param {V} initial_value
 * @param {boolean} [immutable]
 * @returns {Source<V>}
 */
/*#__NO_SIDE_EFFECTS__*/
export function mutable_source(initial_value, immutable = false, trackable = true) {
	const s = source(initial_value);
	if (!immutable) {
		s.equals = safe_equals;
	}

	// bind the signal to the component context, in case we need to
	// track updates to trigger beforeUpdate/afterUpdate callbacks
	if (legacy_mode_flag && trackable && component_context !== null && component_context.l !== null) {
		(component_context.l.s ??= []).push(s);
	}

	return s;
}

/**
 * @template V
 * @param {Value<V>} source
 * @param {V} value
 */
export function mutate(source, value) {
	set(
		source,
		untrack(() => get(source))
	);
	return value;
}

/**
 * Throws if `source` cannot be written to in the current reaction. Called by `set`, and by
 * objects like `SvelteMap` that must check before changing data of their own — those then
 * write the rest of their sources with `unchecked_set`, so that they either change
 * entirely or not at all
 * @param {Value} source
 */
export function check_mutation(source) {
	if (active_reaction === null) return;

	// A fallback tracks dependencies on the reader, but has the same mutation
	// restrictions as the original eager effect, even inside untrack.
	var flags =
		eager_fallback && active_reaction === eager_fallback ? EAGER_EFFECT : active_reaction.f;
	if (
		((flags & EAGER_EFFECT) !== 0 ||
			(!untracking && (flags & (DERIVED | BLOCK_EFFECT | ASYNC)) !== 0)) &&
		is_runes() &&
		(current_sources === null || !current_sources.has(source))
	) {
		e.state_unsafe_mutation();
	}
}

/**
 * @template V
 * @param {Value<V>} source
 * @param {V} value
 * @returns {V}
 */
export function set(source, value) {
	check_mutation(source);
	return unchecked_set(source, value);
}

/**
 * Like `set`, but without `check_mutation`. Only use this after checking a source that
 * belongs to the same object (such as its version)
 * TODO 6.0 many calls to `unchecked_set` could be `internal_set`, once we
 * get rid of `legacy_updates`
 * @template V
 * @param {Value<V>} source
 * @param {V} value
 * @returns {V}
 */
export function unchecked_set(source, value) {
	if (DEV) {
		tag_proxy(value, /** @type {string} */ (source.label));
	}

	return internal_set(source, value, legacy_updates);
}

/**
 * @template V
 * @param {Value<V>} source
 * @param {V} value
 * @param {Effect[] | null} [updated_during_traversal]
 * @returns {V}
 */
export function internal_set(source, value, updated_during_traversal = null) {
	var same = source.equals(value) && (source.f & ERROR_VALUE) === 0;
	var entry = batch_values?.get(source);

	// A value that equals the real one may still overwrite a different value in the active view.
	if (!same || (entry !== undefined && (entry.e || !source.equals.call(entry, value)))) {
		var callback = source.o;

		if (callback !== undefined) {
			// the old tree stops reporting to this source's callback, the new one starts
			remove_onchange(source.v, callback);
			attach_onchange(value, callback, /** @type {Effect | null} */ (source.oe));
		}

		var batch = Batch.ensure();

		// If we are assigning to a dirty derived we eagerly execute it to track the dependencies. (Not if
		// it's assigned already: it tracks them, and its flags don't tell whether the assignment still holds,
		// which is what other views see when they undo this one — see `is_dirty`)
		if ((source.f & (DERIVED | DIRTY | ASSIGNED)) === (DERIVED | DIRTY)) {
			execute_derived(/** @type {Derived} */ (source));
		}

		batch.capture(source, value, same, false, updated_during_traversal);

		if (DEV) {
			if (tracing_mode_flag || active_effect !== null) {
				source.updated ??= new Map();
				source_stacks.add(source);

				// For performance reasons, when not using $inspect.trace, we only start collecting stack traces
				// after the same source has been updated more than 5 times in the same flush cycle.
				const count = (source.updated.get('')?.count ?? 0) + 1;
				source.updated.set('', { error: /** @type {any} */ (null), count });

				if (tracing_mode_flag || count > 5) {
					const error = get_error('updated at');

					if (error !== null) {
						let entry = source.updated.get(error.stack);

						if (!entry) {
							entry = { error, count: 0 };
							source.updated.set(error.stack, entry);
						}

						entry.count++;
					}
				}
			}

			if (active_effect !== null) {
				source.set_during_effect = true;
			}
		}

		// Record this write so that once we know all the effect's dependencies,
		// we can check whether the write should cause the effect to run again.
		if (
			is_runes() &&
			active_effect !== null &&
			(active_effect.f & (DIRTY | MAYBE_DIRTY | BRANCH_EFFECT | ROOT_EFFECT)) === 0
		) {
			record_write(source);
		}

		if (callback !== undefined) callback();
	} else if (is_destroying_effect) {
		// not a change, but the teardown no longer sees a reverted value
		teardown_write(source);
	}

	return value;
}

/**
 * Registers `onchange` on a state source: it fires when the source is reassigned, and
 * every proxy tree the source holds reports its mutations to it
 * @template {Source} S
 * @param {S} source
 * @param {(() => void) | undefined} callback
 * @returns {S}
 */
export function onchange(source, callback) {
	if (callback === undefined) return source;

	var running = false;

	// one guard per declaration, shared by the reassignment path and every proxy tree
	// the source holds, so a callback that writes its own state runs once
	source.o = () => {
		if (running) return;
		running = true;

		try {
			callback();
		} finally {
			running = false;
		}
	};

	source.oe = active_effect;
	attach_onchange(source.v, source.o, active_effect);
	return source;
}

/**
 * @param {unknown} value
 * @param {() => void} callback
 * @param {Effect | null} owner the effect that registered `callback`, which owns its effect in every tree
 */
function attach_onchange(value, callback, owner) {
	if (typeof value === 'object' && value !== null && STATE_SYMBOL in value) {
		var previous_effect = active_effect;
		set_active_effect(owner);

		try {
			proxy(value, callback);
		} finally {
			set_active_effect(previous_effect);
		}
	}
}

export function flush_eager_effects() {
	// eager effects run in the real world, not in the view of a batch
	in_real_world(run_eager_effects);
}

function run_eager_effects() {
	for (const effect of eager_effects) {
		// an effect that throws must not stay queued, or the next unrelated write would rethrow it
		eager_effects.delete(effect);

		// Mark clean inspect-effects as maybe dirty and then check their dirtiness
		// instead of just updating the effects - this way we avoid overfiring.
		if ((effect.f & (DIRTY | MAYBE_DIRTY)) === 0) {
			set_signal_status(effect, MAYBE_DIRTY);
		}

		let dirty;

		try {
			dirty = is_dirty(effect);
		} catch {
			// Dirty-checking can evaluate derived dependencies and throw in cases where
			// parent effects are about to destroy this eager effect. Run the effect so
			// its own error handling can deal with transient failures.
			dirty = true;
		}

		if (dirty) {
			update_effect(effect);
		}
	}
}

/**
 * @template {number | bigint} T
 * @param {Source<T>} source
 * @param {1 | -1} [d]
 * @returns {T}
 */
export function update(source, d = 1) {
	var value = get(source);
	var result = d === 1 ? value++ : value--;

	check_mutation(source);
	unchecked_set(source, value);

	// @ts-expect-error
	return result;
}

/**
 * @template {number | bigint} T
 * @param {Source<T>} source
 * @param {1 | -1} [d]
 * @returns {T}
 */
export function update_pre(source, d = 1) {
	var value = get(source);

	check_mutation(source);

	// @ts-expect-error
	// eslint-disable-next-line no-useless-assignment -- `++`/`--` used for return value, not side effect on `value`
	return unchecked_set(source, d === 1 ? ++value : --value);
}

/**
 * Silently (without using `get`) increment a source
 * @param {Source<number>} source
 */
export function increment(source) {
	check_mutation(source);
	unchecked_increment(source);
}

/**
 * Like `increment`, but without `check_mutation` — see `unchecked_set`
 * @param {Source<number>} source
 */
export function unchecked_increment(source) {
	unchecked_set(source, source.v + 1);
}
