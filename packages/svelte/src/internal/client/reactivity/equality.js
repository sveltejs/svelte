/** @import { Equals } from '#client' */

/** @type {Equals} */
export function equals(value) {
	// Treat NaN as equal to itself, matching safe_not_equal and Object.is semantics.
	return value === this.v || (value !== value && this.v !== this.v);
}

/**
 * @param {unknown} a
 * @param {unknown} b
 * @returns {boolean}
 */
export function safe_not_equal(a, b) {
	return a != a
		? b == b
		: a !== b || (a !== null && typeof a === 'object') || typeof a === 'function';
}

/** @type {Equals} */
export function safe_equals(value) {
	return !safe_not_equal(value, this.v);
}
