import * as w from '../warnings.js';
import { get_proxied_value } from '../proxy.js';

/**
 * The index `Array.prototype.indexOf`/`includes` start from, per the spec
 * (`from_index` is clamped to `0..length`; negative counts from the end).
 * @param {number | undefined} from_index
 * @param {number} length
 * @returns {number}
 */
function start_index(from_index, length) {
	if (from_index === undefined) return 0;

	let index = Number(from_index);

	if (Number.isNaN(index)) return 0;

	index = Math.trunc(index);

	return index < 0 ? Math.max(length + index, 0) : Math.min(index, length);
}

/**
 * The index `Array.prototype.lastIndexOf` starts from, per the spec
 * (`from_index` is clamped to `-1..length - 1`, negative counting from the
 * end). A negative result means the search visits no elements at all. An
 * omitted bound is passed as `Infinity` by the caller; an explicit `undefined`
 * converts to zero here, the way `Number(undefined)` does.
 * @param {number | undefined} from_index
 * @param {number} length
 * @returns {number}
 */
function last_start_index(from_index, length) {
	let index = Number(from_index);

	if (Number.isNaN(index)) index = 0;
	else index = Math.trunc(index);

	return index >= 0 ? Math.min(index, length - 1) : length + index;
}

export function init_array_prototype_warnings() {
	const array_prototype = Array.prototype;
	// The REPL ends up here over and over, and this prevents it from adding more and more patches
	// of the same kind to the prototype, which would slow down everything over time.
	// @ts-expect-error
	const cleanup = Array.__svelte_cleanup;
	if (cleanup) {
		cleanup();
	}

	const { indexOf, lastIndexOf, includes } = array_prototype;

	array_prototype.indexOf = function (item, from_index) {
		const index = indexOf.call(this, item, from_index);

		if (
			index === -1 &&
			typeof this === 'object' &&
			this !== null &&
			typeof item === 'object' &&
			item !== null
		) {
			// `indexOf` skips holes, so only elements the search could reach
			// count: a hole reads as `undefined` but is not an element.
			for (let i = start_index(from_index, this.length); i < this.length; i += 1) {
				if (!(i in this)) continue;

				if (get_proxied_value(this[i]) === item) {
					w.state_proxy_equality_mismatch({ operator: 'array.indexOf(...)' });
					break;
				}
			}
		}

		return index;
	};

	array_prototype.lastIndexOf = function (item, from_index) {
		// `lastIndexOf` only searches from the end when the bound is omitted. An
		// explicit `undefined` converts to 0, so it has to be passed through and
		// used by the rescan below rather than replaced with the last index.
		const has_bound = arguments.length > 1;
		const index = has_bound
			? lastIndexOf.call(this, item, from_index)
			: lastIndexOf.call(this, item);

		if (
			index === -1 &&
			typeof this === 'object' &&
			this !== null &&
			typeof item === 'object' &&
			item !== null
		) {
			// `lastIndexOf` searches backwards from `from_index`, and skips
			// holes. A `from_index` below `-length` visits no elements at all.
			const bound = has_bound ? from_index : Infinity;

			for (let i = last_start_index(bound, this.length); i >= 0; i -= 1) {
				if (!(i in this)) continue;

				if (get_proxied_value(this[i]) === item) {
					w.state_proxy_equality_mismatch({ operator: 'array.lastIndexOf(...)' });
					break;
				}
			}
		}

		return index;
	};

	array_prototype.includes = function (item, from_index) {
		const has = includes.call(this, item, from_index);

		if (
			!has &&
			typeof this === 'object' &&
			this !== null &&
			typeof item === 'object' &&
			item !== null
		) {
			// Only elements at or after `from_index` were searched. Holes read as
			// `undefined`, so they cannot be a proxied object mismatch.
			for (let i = start_index(from_index, this.length); i < this.length; i += 1) {
				if (get_proxied_value(this[i]) === item) {
					w.state_proxy_equality_mismatch({ operator: 'array.includes(...)' });
					break;
				}
			}
		}

		return has;
	};

	// @ts-expect-error
	Array.__svelte_cleanup = () => {
		array_prototype.indexOf = indexOf;
		array_prototype.lastIndexOf = lastIndexOf;
		array_prototype.includes = includes;
	};
}

/**
 * @param {any} a
 * @param {any} b
 * @param {boolean} equal
 * @returns {boolean}
 */
export function strict_equals(a, b, equal = true) {
	// try-catch needed because this tries to read properties of `a` and `b`,
	// which could be disallowed for example in a secure context
	try {
		if ((a === b) !== (get_proxied_value(a) === get_proxied_value(b))) {
			w.state_proxy_equality_mismatch({ operator: equal ? '===' : '!==' });
		}
	} catch {}

	return (a === b) === equal;
}

/**
 * @param {any} a
 * @param {any} b
 * @param {boolean} equal
 * @returns {boolean}
 */
export function equals(a, b, equal = true) {
	if ((a == b) !== (get_proxied_value(a) == get_proxied_value(b))) {
		w.state_proxy_equality_mismatch({ operator: equal ? '==' : '!=' });
	}

	return (a == b) === equal;
}
