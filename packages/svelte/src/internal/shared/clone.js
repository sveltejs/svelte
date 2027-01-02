/** @import { Snapshot } from './types' */
import { DEV } from 'esm-env';
import * as w from './warnings.js';
import {
	define_property,
	get_prototype_of,
	has_own_property,
	is_array,
	object_prototype
} from './utils.js';

/**
 * State shared by everything inside a `null`-prototype object
 * @typedef {{
 *   serialized: boolean;
 *   collections: Array<{ source: Map<any, any> | Set<any>, copy: any, path: string }>;
 * }} Detached
 */

/**
 * @template T
 * @param {T} value
 * @param {boolean} [skip_warning]
 * @param {boolean} [no_tojson]
 * @returns {Snapshot<T>}
 */
export function snapshot(value, skip_warning = false, no_tojson = false) {
	if (DEV && !skip_warning) {
		/** @type {string[]} */
		const paths = [];

		const copy = clone(value, new Map(), '', paths, null, no_tojson);
		if (paths.length === 1 && paths[0] === '') {
			// value could not be cloned
			w.state_snapshot_uncloneable();
		} else if (paths.length > 0) {
			// some properties could not be cloned
			const slice = paths.length > 10 ? paths.slice(0, 7) : paths.slice(0, 10);
			const excess = paths.length - slice.length;

			let uncloned = slice.map((path) => `- <value>${path}`).join('\n');
			if (excess > 0) uncloned += `\n- ...and ${excess} more`;

			w.state_snapshot_uncloneable({ properties: uncloned });
		}

		return copy;
	}

	return clone(value, new Map(), '', null, null, no_tojson);
}

/**
 * @template T
 * @param {T} value
 * @param {Map<T, Snapshot<T>>} cloned
 * @param {string} path
 * @param {string[] | null} paths In dev, the properties that could not be cloned. `null` if we don't need to warn about them
 * @param {null | T} [original] The original value, if `value` was produced from a `toJSON` call
 * @param {boolean} [no_tojson]
 * @param {null | Detached} [detached] Set if `value` is inside a `null`-prototype object, in which
 *   case we have to detach everything, or warn if we can't
 * @returns {Snapshot<T>}
 */
function clone(value, cloned, path, paths, original = null, no_tojson = false, detached = null) {
	if (typeof value === 'object' && value !== null) {
		var unwrapped = cloned.get(value);
		if (unwrapped !== undefined) return unwrapped;

		/** @type {Snapshot<any>} */
		var copy;

		if (value instanceof Map || value instanceof Set) {
			var is_map = value instanceof Map;

			if (detached === null) {
				return /** @type {Snapshot<any>} */ (is_map ? new Map(value) : new Set(value));
			}

			// The entries are added by `clone_null_prototype`
			copy = register(cloned, value, original, is_map ? new Map() : new Set());
			detached.collections.push({ source: value, copy, path });
			return copy;
		}

		if (is_array(value)) {
			copy = register(cloned, value, original, Array(value.length));

			for (var i = 0; i < value.length; i += 1) {
				var element = value[i];
				if (i in value) {
					copy[i] = clone(
						element,
						cloned,
						DEV ? `${path}[${i}]` : path,
						paths,
						null,
						no_tojson,
						detached
					);
				}
			}

			// Keep properties like `index` and `input` on regex matches
			if (detached !== null) {
				clone_properties(value, copy, cloned, path, paths, no_tojson, detached);
			}

			return copy;
		}

		var prototype = get_prototype_of(value);

		if (
			prototype === object_prototype ||
			(prototype === null &&
				(no_tojson || typeof (/** @type {T & { toJSON?: any } } */ (value).toJSON) !== 'function'))
		) {
			if (prototype === null && detached === null) {
				return register(
					cloned,
					value,
					original,
					clone_null_prototype(value, path, paths, no_tojson)
				);
			}

			copy = register(cloned, value, original, {});
			clone_properties(value, copy, cloned, path, paths, no_tojson, detached);
			return copy;
		}

		if (value instanceof Date) {
			// Ensure SvelteDate snapshots are tracked
			value.getTime();
		} else if (
			typeof (/** @type {T & { toJSON?: any } } */ (value).toJSON) === 'function' &&
			!no_tojson
		) {
			if (detached !== null) detached.serialized = true;

			return clone(
				/** @type {T & { toJSON(): any } } */ (value).toJSON(),
				cloned,
				DEV ? `${path}.toJSON()` : path,
				paths,
				// Associate the instance with the toJSON clone
				value,
				no_tojson,
				detached
			);
		}
	}

	if (value instanceof EventTarget || value instanceof URL) {
		// can't be cloned (for a `URL`, `structuredClone` returns `{}` in Node 20 instead of throwing)
		if (DEV && detached !== null) paths?.push(path);
		return /** @type {Snapshot<T>} */ (value);
	}

	try {
		var result = /** @type {Snapshot<T>} */ (structuredClone(value));
		if (detached !== null && typeof value === 'object' && value !== null) {
			register(cloned, value, original, result);
		}
		return result;
	} catch (e) {
		if (DEV) {
			paths?.push(path);
		}

		return /** @type {Snapshot<T>} */ (value);
	}
}

/**
 * Clone a `null`-prototype object, such as the result of `Object.groupBy`. Unlike in other objects,
 * everything inside is detached, including `Map` and `Set` entries and extra array properties. It has
 * its own cache, because copies made outside of it are not necessarily detached
 * @param {any} value
 * @param {string} path
 * @param {string[] | null} paths
 * @param {boolean} no_tojson
 */
function clone_null_prototype(value, path, paths, no_tojson) {
	/** @type {Map<any, any>} */
	var cloned = new Map();

	/** @type {Detached} */
	var detached = { serialized: false, collections: [] };

	var paths_length = paths?.length;

	try {
		var copy = clone(value, cloned, path, paths, null, no_tojson, detached);

		// `Snapshot<T>` doesn't change the types of `Map` and `Set` entries, so we can't use `toJSON`
		// for them, nor reuse copies that contain the result of a `toJSON` call. We only know if there
		// are any once everything outside of the collections is cloned
		if (detached.serialized) {
			cloned = new Map(detached.collections.map(({ source, copy }) => [source, copy]));
		}

		// Nested collections are added to the array while we iterate over it
		for (var { source, copy: target, path: base } of detached.collections) {
			var i = 0;

			for (var entry of source) {
				if (source instanceof Map) {
					var entry_path = DEV ? `${base}.entries()[${i++}]` : base;
					target.set(
						clone(entry[0], cloned, DEV ? `${entry_path}[0]` : base, paths, null, true, detached),
						clone(entry[1], cloned, DEV ? `${entry_path}[1]` : base, paths, null, true, detached)
					);
				} else {
					var item_path = DEV ? `${base}.values()[${i++}]` : base;
					target.add(clone(entry, cloned, item_path, paths, null, true, detached));
				}
			}
		}

		return copy;
	} catch {
		// A getter threw. Discard the partial copy and return the original
		if (DEV && paths !== null) {
			paths.length = /** @type {number} */ (paths_length);
			paths.push(path);
		}

		return value;
	}
}

/**
 * Register a copy before visiting its contents, so that cycles and aliases are preserved
 * @param {Map<any, any>} cloned
 * @param {any} value
 * @param {any} original
 * @param {any} copy
 */
function register(cloned, value, original, copy) {
	cloned.set(value, copy);
	if (original !== null) cloned.set(original, copy);
	return copy;
}

/**
 * Clone the own enumerable properties of `value` that `copy` doesn't have yet
 * @param {any} value
 * @param {any} copy
 * @param {Map<any, any>} cloned
 * @param {string} path
 * @param {string[] | null} paths
 * @param {boolean} no_tojson
 * @param {null | Detached} detached
 */
function clone_properties(value, copy, cloned, path, paths, no_tojson, detached) {
	for (var key of Object.keys(value)) {
		if (has_own_property.call(copy, key)) continue;

		// Define an own data property so `__proto__` cannot invoke an inherited setter.
		define_property(copy, key, {
			value: clone(
				value[key],
				cloned,
				DEV ? `${path}.${key}` : path,
				paths,
				null,
				no_tojson,
				detached
			),
			writable: true,
			enumerable: true,
			configurable: true
		});
	}
}
