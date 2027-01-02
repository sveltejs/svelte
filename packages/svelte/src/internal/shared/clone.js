/** @import { Snapshot } from './types' */
import { DEV } from 'esm-env';
import * as w from './warnings.js';
import { define_property, get_prototype_of, is_array, object_prototype } from './utils.js';

/**
 * In dev, we keep track of which properties could not be cloned. In prod
 * we don't bother, but we keep a dummy array around so that the
 * signature stays the same
 * @type {string[]}
 */
const empty = [];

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

	return clone(value, new Map(), '', empty, null, no_tojson);
}

/**
 * @template T
 * @param {T} value
 * @param {Map<T, Snapshot<T>>} cloned
 * @param {string} path
 * @param {string[]} paths
 * @param {null | T} [original] The original value, if `value` was produced from a `toJSON` call
 * @param {boolean} [no_tojson]
 * @returns {Snapshot<T>}
 */
function clone(value, cloned, path, paths, original = null, no_tojson = false) {
	if (typeof value === 'object' && value !== null) {
		var unwrapped = cloned.get(value);
		if (unwrapped !== undefined) return unwrapped;

		if (value instanceof Map) {
			/** @type {Map<any, any>} */
			var map_copy = new Map();
			cloned.set(value, /** @type {Snapshot<T>} */ (map_copy));

			if (original !== null) {
				cloned.set(original, /** @type {Snapshot<T>} */ (map_copy));
			}

			for (var [map_key, entry] of value) {
				map_copy.set(
					clone(map_key, cloned, DEV ? `${path}.keys()` : path, paths, null, no_tojson),
					clone(
						entry,
						cloned,
						DEV
							? `${path}.get(${
									typeof map_key === 'string' || typeof map_key === 'number' || typeof map_key === 'boolean'
										? JSON.stringify(map_key)
										: '...'
								})`
							: path,
						paths,
						null,
						no_tojson
					)
				);
			}

			return /** @type {Snapshot<T>} */ (map_copy);
		}

		if (value instanceof Set) {
			/** @type {Set<any>} */
			var set_copy = new Set();
			cloned.set(value, /** @type {Snapshot<T>} */ (set_copy));

			if (original !== null) {
				cloned.set(original, /** @type {Snapshot<T>} */ (set_copy));
			}

			for (var item of value) {
				set_copy.add(
					clone(item, cloned, DEV ? `${path}.values()` : path, paths, null, no_tojson)
				);
			}

			return /** @type {Snapshot<T>} */ (set_copy);
		}

		if (is_array(value)) {
			var copy = /** @type {Snapshot<any>} */ (Array(value.length));
			cloned.set(value, copy);

			if (original !== null) {
				cloned.set(original, copy);
			}

			for (var i = 0; i < value.length; i += 1) {
				var element = value[i];
				if (i in value) {
					copy[i] = clone(element, cloned, DEV ? `${path}[${i}]` : path, paths, null, no_tojson);
				}
			}

			return copy;
		}

		if (get_prototype_of(value) === object_prototype) {
			/** @type {Snapshot<any>} */
			copy = {};
			cloned.set(value, copy);

			if (original !== null) {
				cloned.set(original, copy);
			}

			for (var key of Object.keys(value)) {
				// Define an own data property so `__proto__` cannot invoke an inherited setter.
				define_property(copy, key, {
					value: clone(
						// @ts-expect-error
						value[key],
						cloned,
						DEV ? `${path}.${key}` : path,
						paths,
						null,
						no_tojson
					),
					writable: true,
					enumerable: true,
					configurable: true
				});
			}

			return copy;
		}

		if (value instanceof Date) {
			// Ensure SvelteDate snapshots are tracked
			value.getTime();
			return /** @type {Snapshot<T>} */ (structuredClone(value));
		}

		if (typeof (/** @type {T & { toJSON?: any } } */ (value).toJSON) === 'function' && !no_tojson) {
			return clone(
				/** @type {T & { toJSON(): any } } */ (value).toJSON(),
				cloned,
				DEV ? `${path}.toJSON()` : path,
				paths,
				// Associate the instance with the toJSON clone
				value
			);
		}
	}

	if (value instanceof EventTarget) {
		// can't be cloned
		return /** @type {Snapshot<T>} */ (value);
	}

	try {
		return /** @type {Snapshot<T>} */ (structuredClone(value));
	} catch (e) {
		if (DEV) {
			paths.push(path);
		}

		return /** @type {Snapshot<T>} */ (value);
	}
}
