/** @import { Snapshot } from './types' */
import { DEV } from 'esm-env';
import * as w from './warnings.js';
import { define_property, get_prototype_of, is_array, object_prototype } from './utils.js';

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
 * Register the copy before visiting its contents so cycles and shared references survive.
 * @param {Map<any, any>} cloned
 * @param {any} value
 * @param {any} original
 * @param {Snapshot<any>} copy
 */
function register(cloned, value, original, copy) {
	cloned.set(value, copy);
	if (original !== null) cloned.set(original, copy);
	return copy;
}

/**
 * @template T
 * @param {T} value
 * @param {Map<T, Snapshot<T>>} cloned
 * @param {string} path
 * @param {string[] | null} paths
 * @param {null | T} [original] The original value, if `value` was produced from a `toJSON` call
 * @param {boolean} [no_tojson]
 * @returns {Snapshot<T>}
 */
function clone(value, cloned, path, paths, original = null, no_tojson = false) {
	if (typeof value === 'object' && value !== null) {
		var unwrapped = cloned.get(value);
		if (unwrapped !== undefined) return unwrapped;

		if (value instanceof Map) {
			var map = register(cloned, value, original, new Map());

			var i = 0;
			for (var [map_key, map_value] of value) {
				var prefix = DEV ? `${path}.entries()[${i++}]` : path;
				map.set(
					clone(map_key, cloned, DEV ? `${prefix}[0]` : path, paths, null, no_tojson),
					clone(map_value, cloned, DEV ? `${prefix}[1]` : path, paths, null, no_tojson)
				);
			}

			return map;
		}

		if (value instanceof Set) {
			var set = register(cloned, value, original, new Set());

			i = 0;
			for (var entry of value) {
				set.add(
					clone(entry, cloned, DEV ? `${path}.values()[${i++}]` : path, paths, null, no_tojson)
				);
			}

			return set;
		}

		if (is_array(value)) {
			var array = register(cloned, value, original, Array(value.length));

			for (i = 0; i < value.length; i += 1) {
				var element = value[i];
				if (i in value) {
					array[i] = clone(element, cloned, DEV ? `${path}[${i}]` : path, paths, null, no_tojson);
				}
			}

			return array;
		}

		if (get_prototype_of(value) === object_prototype) {
			var object = register(cloned, value, original, {});

			for (var key of Object.keys(value)) {
				// Define an own data property so `__proto__` cannot invoke an inherited setter.
				define_property(object, key, {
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

			return object;
		}

		if (value instanceof Date) {
			// Ensure SvelteDate snapshots are tracked
			value.getTime();
		} else if (
			!no_tojson &&
			typeof (/** @type {T & { toJSON?: any } } */ (value).toJSON) === 'function'
		) {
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
		var copy = /** @type {Snapshot<T>} */ (structuredClone(value));
		if (typeof value === 'object' && value !== null) {
			register(cloned, value, original, copy);
		}
		return copy;
	} catch (e) {
		if (DEV) {
			paths?.push(path);
		}

		return /** @type {Snapshot<T>} */ (value);
	}
}
