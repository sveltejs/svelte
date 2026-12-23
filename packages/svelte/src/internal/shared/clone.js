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
 * @param {boolean} [detach] Whether `value` is inside a `null`-prototype object that `structuredClone`
 *   rejected. Like `structuredClone`, we then have to detach everything, or warn if we can't
 * @returns {Snapshot<T>}
 */
function clone(value, cloned, path, paths, original = null, no_tojson = false, detach = false) {
	if (typeof value === 'object' && value !== null) {
		var unwrapped = cloned.get(value);
		if (unwrapped !== undefined) return unwrapped;

		/** @type {Snapshot<any>} */
		var copy;
		var i = 0;

		if (value instanceof Map) {
			if (!detach) return /** @type {Snapshot<T>} */ (new Map(value));

			copy = register(cloned, value, original, new Map());

			for (var [k, v] of value) {
				var entry_path = DEV ? `${path}.entries()[${i++}]` : path;
				copy.set(
					clone(k, cloned, DEV ? `${entry_path}[0]` : path, paths, null, no_tojson, detach),
					clone(v, cloned, DEV ? `${entry_path}[1]` : path, paths, null, no_tojson, detach)
				);
			}

			return copy;
		}

		if (value instanceof Set) {
			if (!detach) return /** @type {Snapshot<T>} */ (new Set(value));

			copy = register(cloned, value, original, new Set());

			for (var item of value) {
				var item_path = DEV ? `${path}.values()[${i++}]` : path;
				copy.add(clone(item, cloned, item_path, paths, null, no_tojson, detach));
			}

			return copy;
		}

		if (is_array(value)) {
			copy = register(cloned, value, original, Array(value.length));

			for (; i < value.length; i += 1) {
				var element = value[i];
				if (i in value) {
					copy[i] = clone(
						element,
						cloned,
						DEV ? `${path}[${i}]` : path,
						paths,
						null,
						no_tojson,
						detach
					);
				}
			}

			// Keep properties like `index` and `input` on regex matches
			if (detach) clone_properties(value, copy, cloned, path, paths, no_tojson, detach);

			return copy;
		}

		var prototype = get_prototype_of(value);

		if (prototype === object_prototype) {
			copy = register(cloned, value, original, {});
			clone_properties(value, copy, cloned, path, paths, no_tojson, detach);
			return copy;
		}

		if (
			prototype === null &&
			(no_tojson || typeof (/** @type {T & { toJSON?: any } } */ (value).toJSON) !== 'function')
		) {
			var cloned_size = cloned.size;
			var paths_length = paths.length;

			try {
				// `structuredClone` detaches everything inside a `null`-prototype object (such as
				// the result of `Object.groupBy`)...
				if (!detach) return register(cloned, value, original, structuredClone(value));
			} catch (e) {
				// ...but throws if it contains a proxy or something uncloneable, in which case we
				// copy it like a plain object. Other errors come from getters, so don't retry those
				if (/** @type {any} */ (e)?.name !== 'DataCloneError') {
					if (DEV) paths.push(path);
					return /** @type {Snapshot<T>} */ (value);
				}
			}

			try {
				copy = register(cloned, value, original, {});
				clone_properties(value, copy, cloned, path, paths, no_tojson, true);
				return copy;
			} catch {
				// A getter threw. Forget the partial copies and return the original
				for (var key of [...cloned.keys()].slice(cloned_size)) cloned.delete(key);
				paths.length = paths_length;
				if (DEV) paths.push(path);
				return /** @type {Snapshot<T>} */ (value);
			}
		}

		if (value instanceof Date) {
			// Ensure SvelteDate snapshots are tracked
			value.getTime();
		} else if (
			typeof (/** @type {T & { toJSON?: any } } */ (value).toJSON) === 'function' &&
			!no_tojson
		) {
			return clone(
				/** @type {T & { toJSON(): any } } */ (value).toJSON(),
				cloned,
				DEV ? `${path}.toJSON()` : path,
				paths,
				// Associate the instance with the toJSON clone
				value,
				no_tojson,
				detach
			);
		}
	}

	if (value instanceof EventTarget) {
		// can't be cloned
		if (DEV && detach) paths.push(path);
		return /** @type {Snapshot<T>} */ (value);
	}

	try {
		var result = /** @type {Snapshot<T>} */ (structuredClone(value));
		if (detach && typeof value === 'object' && value !== null) {
			register(cloned, value, original, result);
		}
		return result;
	} catch (e) {
		if (DEV) {
			paths.push(path);
		}

		return /** @type {Snapshot<T>} */ (value);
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
 * @param {string[]} paths
 * @param {boolean} no_tojson
 * @param {boolean} detach
 */
function clone_properties(value, copy, cloned, path, paths, no_tojson, detach) {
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
				detach
			),
			writable: true,
			enumerable: true,
			configurable: true
		});
	}
}
