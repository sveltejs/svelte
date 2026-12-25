/** @import { Batch } from './batch.js' */
import { async_mode_flag } from '../../flags/index.js';
import { batch_values, current_batch, view_batch } from './batch.js';

/**
 * @typedef {{ previous: Map<any, any>, current: Map<any, any> }} CollectionRecord
 */

/** @type {WeakMap<Batch, Map<object, CollectionRecord>>} */
const map_records = new WeakMap();

/** @type {WeakMap<Batch, Map<object, { previous: Set<any>, current: Set<any> }>>} */
const set_records = new WeakMap();

/**
 * @param {any} map
 * @returns {Map<any, any>}
 */
function snapshot_map(map) {
	return new Map(Map.prototype.entries.call(map));
}

/**
 * @param {any} set
 * @returns {Set<any>}
 */
function snapshot_set(set) {
	return new Set(Set.prototype.values.call(set));
}

/**
 * @param {any} map
 * @param {() => void} mutate
 */
export function mutate_map(map, mutate) {
	if (!async_mode_flag || current_batch === null) {
		mutate();
		return;
	}

	/** @type {Batch} */
	const batch = current_batch;
	let batches = map_records.get(batch);

	if (!batches) {
		batches = new Map();
		map_records.set(batch, batches);
	}

	let record = batches.get(map);

	if (!record) {
		record = { previous: snapshot_map(map), current: snapshot_map(map) };
		batches.set(/** @type {object} */ (map), record);
	}

	mutate();
	record.current = snapshot_map(map);
}

/**
 * @param {any} set
 * @param {() => void} mutate
 */
export function mutate_set(set, mutate) {
	if (!async_mode_flag || current_batch === null) {
		mutate();
		return;
	}

	/** @type {Batch} */
	const batch = current_batch;
	let batches = set_records.get(batch);

	if (!batches) {
		batches = new Map();
		set_records.set(batch, batches);
	}

	let record = batches.get(set);

	if (!record) {
		record = { previous: snapshot_set(set), current: snapshot_set(set) };
		batches.set(/** @type {object} */ (set), record);
	}

	mutate();
	record.current = snapshot_set(set);
}

/**
 * The map contents visible in the active batch view, or `null` if the underlying data applies.
 * @param {any} map
 * @returns {Map<any, any> | null}
 */
export function read_map(map) {
	if (!async_mode_flag || batch_values === null || view_batch === null) {
		return null;
	}

	if (!view_batch.is_fork && view_batch.prev === null && view_batch.next === null) {
		return null;
	}

	const undone = view_batch.undone_batches();
	var data = null;

	for (let i = undone.length - 1; i >= 0; i--) {
		const record = map_records.get(undone[i])?.get(/** @type {object} */ (map));
		if (!record) continue;

		if (data === null) data = snapshot_map(map);
		revert_map(data, record.previous, record.current);
	}

	return data;
}

/**
 * @param {any} set
 * @returns {Set<any> | null}
 */
export function read_set(set) {
	if (!async_mode_flag || batch_values === null || view_batch === null) {
		return null;
	}

	if (!view_batch.is_fork && view_batch.prev === null && view_batch.next === null) {
		return null;
	}

	const undone = view_batch.undone_batches();
	var data = null;

	for (let i = undone.length - 1; i >= 0; i--) {
		const record = set_records.get(undone[i])?.get(/** @type {object} */ (set));
		if (!record) continue;

		if (data === null) data = snapshot_set(set);
		revert_set(data, record.previous, record.current);
	}

	return data;
}

/**
 * @param {Map<any, any>} data
 * @param {Map<any, any>} previous
 * @param {Map<any, any>} current
 */
function revert_map(data, previous, current) {
	for (const [k, v] of current) {
		if (!previous.has(k)) {
			data.delete(k);
		} else if (previous.get(k) !== v) {
			data.set(k, previous.get(k));
		}
	}

	for (const [k, v] of previous) {
		if (!current.has(k)) {
			data.set(k, v);
		}
	}
}

/**
 * @param {Set<any>} data
 * @param {Set<any>} previous
 * @param {Set<any>} current
 */
function revert_set(data, previous, current) {
	for (const k of current) {
		if (!previous.has(k)) data.delete(k);
	}

	for (const k of previous) {
		if (!current.has(k)) data.add(k);
	}
}
