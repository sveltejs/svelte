/** @import { Derived, Reaction, Source, Value } from '#client' */
/** @import { Batch } from './batch.js' */
import { ASSIGNED, ASYNC, DERIVED, STORE_SUB } from '#client/constants';
import { get_descriptor } from '../../shared/utils.js';
import {
	active_reaction,
	get,
	get_skipped_deps,
	new_deps,
	untrack,
	update_version
} from '../runtime.js';
import { batch_value, next_mark_version, view_cache } from './batch.js';
import { mutable_source, source } from './sources.js';

// Install these when the first component subscribes to a store. Bundlers
// can drop the dependency walk entirely in apps without store subscriptions.
/** @type {typeof store_rows | undefined} */
export let get_store_rows;
/** @type {typeof capture_store_inputs | undefined} */
export let capture_async_stores;
/** @type {((value: unknown) => boolean) | undefined} */
export let is_store_value;

export function store_source() {
	get_store_rows = store_rows;
	capture_async_stores = capture_store_inputs;
	is_store_value ??= (value) =>
		value !== null && typeof value === 'object' && !!get_list_inputs(false)?.has(value);

	var signal = mutable_source(undefined);
	signal.f |= STORE_SUB;
	return signal;
}

// The same retained group can be read through a store in one view and a
// plain prop in another. Look up its parent collection in the active view.
/** @type {WeakMap<Value, Derived>} */
export const row_collections = new WeakMap();

// Keep the inputs of an async list in the batch that owns its result.
// A different run can resolve first or return the very same array.
/** @type {WeakMap<Value, Source<unknown[][] | null>>} */
const async_lists = new WeakMap();

/** @param {Value} signal */
function async_origin(signal) {
	var origin = async_lists.get(signal);
	if (!origin) {
		origin = source(/** @type {unknown[][] | null} */ (null));
		async_lists.set(signal, origin);
	}
	return origin;
}

/** @param {Value} signal */
function capture_store_inputs(signal) {
	var inputs = get_list_inputs(false);
	var arrays = inputs && Array.from(inputs.keys()).filter(Array.isArray);
	if (!arrays?.length && !async_lists.has(signal)) return;

	/** @param {Batch} batch */
	return (batch) => {
		batch.capture(async_origin(signal), arrays ?? null, false);
	};
}

// A projection belongs to its run. Forks can have different reads of
// the same derived, each with its own array of dependency versions.
/** @typedef {Map<object, Set<unknown[]>>} Members */
/** @type {WeakMap<number[], Members>} */
const projected = new WeakMap();
/** @type {WeakMap<Reaction, { version: number, arrays: Members }>} */
const projecting = new WeakMap();

/** @type {((reaction: Reaction, versions: number[]) => void) | undefined} */
export let save_store_members;

/** @param {Reaction} reaction */
function current_members(reaction) {
	var reads = projecting.get(reaction);
	if (reads?.version === update_version) return reads.arrays;
}

/**
 * Only consider the property that was actually read. Enumerating the
 * contents of a store could invoke getters or proxy traps.
 * @param {any} object
 * @param {PropertyKey} key
 * @param {boolean} [optional]
 */
export function store_member(object, key, optional = false) {
	var value = optional ? object?.[key] : object[key];

	if (active_reaction && is_store_value && Array.isArray(value) && typeof object === 'object') {
		save_store_members ??= (reaction, versions) => {
			var members = current_members(reaction);
			if (members) {
				projected.set(versions, members);
			} else {
				projected.delete(versions);
				projecting.delete(reaction);
			}
		};

		var members = current_members(active_reaction);
		if (!members) {
			projecting.set(active_reaction, { version: update_version, arrays: (members = new Map()) });
		}

		var arrays = members.get(object);
		if (!arrays) members.set(object, (arrays = new Set()));
		arrays.add(value);
	}

	return value;
}

/** @typedef {Map<object, Value | null>} Inputs */

/**
 * A filter or slice can return a new array while retaining the original
 * row objects. In a combined list, only those rows are mutable.
 * @param {unknown[]} rows
 */
function store_rows(rows) {
	var inputs = get_list_inputs(true);
	if (!inputs) return false;

	var direct = inputs.get(rows);
	if (direct !== undefined) {
		if (direct) get(direct);
		return true;
	}

	if (rows.length === 0) return false;

	/** @type {Set<unknown> | undefined} */
	var mutable;
	/** @type {Set<unknown> | undefined} */
	var retained;

	for (const [array, dep] of inputs) {
		if (!Array.isArray(array)) continue;

		// Don't subscribe to individual indices, invoke accessors, or use
		// array methods/iterators supplied by the user.
		var matches = untrack(() => {
			if (!retained) {
				retained = new Set();
				for (var i = 0; i < rows.length; i++) retained.add(get_descriptor(rows, i)?.value);
			}

			var matched = false;
			for (var j = 0; j < array.length; j++) {
				var item = get_descriptor(array, j)?.value;
				if (item !== null && typeof item === 'object' && retained.has(item)) {
					(mutable ??= new Set()).add(item);
					matched = true;
				}
			}
			return matched;
		});

		if (dep && matches) get(dep);
	}

	return mutable;
}

/**
 * Read the current run, including cached prop getters and derived lists.
 * A store used to select a list is not necessarily the source of its rows.
 * Only subscribe through a cached getter when the underlying store supplied
 * the collection or one of its retained objects.
 * @param {boolean} subscribe
 */
function get_list_inputs(subscribe) {
	/** @type {Inputs | undefined} */
	var inputs;
	var version = next_mark_version();
	var reads = current_members(/** @type {Reaction} */ (active_reaction));

	/**
	 * @param {Value} dep
	 * @param {object} value
	 * @param {boolean} indirect
	 * @param {unknown[]} [carrier]
	 */
	function add(dep, value, indirect, carrier) {
		// Even an empty filter must react when a row starts matching.
		if (subscribe && indirect && value === carrier) get(dep);
		(inputs ??= new Map()).set(value, indirect ? dep : null);
	}

	/**
	 * @param {Value} dep
	 * @param {boolean} indirect
	 * @param {unknown[]} [carrier]
	 */
	function visit(dep, indirect, carrier) {
		if ((dep.f & (STORE_SUB | ASYNC)) !== 0) {
			var stored = batch_value(dep);
			if (stored === null || typeof stored !== 'object') return;
			var parent = row_collections.get(dep);
			if (parent) {
				var group = /** @type {unknown[] | { mutable: true | Set<unknown> }} */ (
					(view_cache?.get(parent) ?? parent).v
				);
				if (
					Array.isArray(group) ||
					!group?.mutable ||
					(group.mutable !== true && !group.mutable.has(stored))
				)
					return;
			}
			if ((dep.f & ASYNC) !== 0) {
				if (!Array.isArray(stored)) return;
				var origin = subscribe ? async_origin(dep) : async_lists.get(dep);
				var arrays = origin && (subscribe ? get(origin) : batch_value(origin));
				if (arrays) {
					for (var array of arrays) add(dep, array, indirect, carrier);
				}
				return;
			}
			add(dep, stored, indirect, carrier);
			var projections = reads?.get(stored);
			if (projections) {
				for (var list of projections) add(dep, list, indirect, carrier);
			}
		} else if ((dep.f & DERIVED) !== 0) {
			var d = /** @type {Derived} */ (dep);
			var run = view_cache?.get(d) ?? d;
			if (!('deps' in run) || (run === d && (d.f & ASSIGNED) !== 0)) return;
			if (run.deps === null || run.v === null || typeof run.v !== 'object') return;
			if (d.mv === version) return;
			d.mv = version;
			var current = reads;
			var nested = run.dv && projected.get(run.dv);
			if (nested) reads = nested;
			for (var child of run.deps) visit(child, true, Array.isArray(run.v) ? run.v : carrier);
			reads = current;
		}
	}

	// Reused dependencies come before new ones. Snapshot both lengths as
	// subscribing to an indirect source can append another dependency.
	var skipped = get_skipped_deps();
	var added = new_deps?.length ?? 0;
	var previous = /** @type {Value[]} */ (active_reaction?.deps);
	for (var i = 0; i < skipped; i++) visit(previous[i], false);
	if (new_deps !== null) {
		for (var j = 0; j < added; j++) visit(new_deps[j], false);
	}

	return inputs;
}
