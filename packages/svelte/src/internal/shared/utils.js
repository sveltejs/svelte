// Store the references to globals in case someone tries to monkey patch these, causing the below
// to de-opt (this occurs often when using popular extensions).
export var is_array = Array.isArray;
export var index_of = Array.prototype.indexOf;
export var includes = Array.prototype.includes;
export var array_from = Array.from;
export var object_keys = Object.keys;
export var define_property = Object.defineProperty;
export var get_descriptor = Object.getOwnPropertyDescriptor;
export var get_descriptors = Object.getOwnPropertyDescriptors;
export var object_prototype = Object.prototype;
export var array_prototype = Array.prototype;
export var get_prototype_of = Object.getPrototypeOf;

/**
 * Walks the prototype chain to find the property descriptor for `key`.
 * Stops at `Object.prototype` so plain-object lookups behave the same as
 * `Object.getOwnPropertyDescriptor`. Used so that class instances — whose
 * accessors live on the prototype — work the same as POJOs in places where
 * we need to detect a getter/setter pair (e.g. spread/`mount` props).
 * @param {any} obj
 * @param {string | symbol} key
 * @returns {PropertyDescriptor | undefined}
 */
export function get_descriptor_in_chain(obj, key) {
	var current = obj;
	while (current != null && current !== object_prototype) {
		var descriptor = get_descriptor(current, key);
		if (descriptor !== undefined) return descriptor;
		current = get_prototype_of(current);
	}
}
export var is_extensible = Object.isExtensible;
export var has_own_property = Object.prototype.hasOwnProperty;

/**
 * @param {any} thing
 * @returns {thing is Function}
 */
export function is_function(thing) {
	return typeof thing === 'function';
}

export const noop = () => {};

// Adapted from https://github.com/then/is-promise/blob/master/index.js
// Distributed under MIT License https://github.com/then/is-promise/blob/master/LICENSE

/**
 * @template [T=any]
 * @param {any} value
 * @returns {value is PromiseLike<T>}
 */
export function is_promise(value) {
	return typeof value?.then === 'function';
}

/** @param {Function} fn */
export function run(fn) {
	return fn();
}

/** @param {Array<() => void>} arr */
export function run_all(arr) {
	for (var i = 0; i < arr.length; i++) {
		arr[i]();
	}
}

/**
 * `array.push(...items)` overflows the stack for large `items`.
 * @template T
 * @param {T[]} array
 * @param {T[]} items
 */
export function push_array(array, items) {
	for (var i = 0; i < items.length; i++) {
		array.push(items[i]);
	}
}

/**
 * TODO replace with Promise.withResolvers once supported widely enough
 * @template [T=void]
 */
export function deferred() {
	/** @type {(value: T) => void} */
	var resolve;

	/** @type {(reason: any) => void} */
	var reject;

	/** @type {Promise<T>} */
	var promise = new Promise((res, rej) => {
		resolve = res;
		reject = rej;
	});

	// @ts-expect-error
	return { promise, resolve, reject };
}

/**
 * @template V
 * @param {V} value
 * @param {V | (() => V)} fallback
 * @param {boolean} [lazy]
 * @returns {V}
 */
export function fallback(value, fallback, lazy = false) {
	return value === undefined
		? lazy
			? /** @type {() => V} */ (fallback)()
			: /** @type {V} */ (fallback)
		: value;
}

/**
 * When encountering a situation like `let [a, b, c] = $derived(blah())`,
 * we need to stash an intermediate value that `a`, `b`, and `c` derive
 * from, in case it's an iterable
 * @template T
 * @param {ArrayLike<T> | Iterable<T>} value
 * @param {number} [n]
 * @returns {Array<T>}
 */
export function to_array(value, n) {
	// return arrays unchanged
	if (Array.isArray(value)) {
		return value;
	}

	// if `n` is unspecified (indicates a rest element, which means
	// we're not concerned about unbounded iterables) convert to an
	// array with `Array.from`
	if (n === undefined) {
		return Array.from(value);
	}

	// if value is array-like but not iterable, copy at most `n` values
	if (!(Symbol.iterator in Object(value))) {
		const length = Math.min(n, /** @type {ArrayLike<T>} */ (value).length);
		return Array.from({ length }, (_, i) => /** @type {ArrayLike<T>} */ (value)[i]);
	}

	// otherwise, populate an array with `n` values

	/** @type {T[]} */
	const array = [];

	for (const element of /** @type {Iterable<T>} */ (value)) {
		array.push(element);
		if (array.length === n) break;
	}

	return array;
}

/**
 * @param {Record<string | symbol, unknown>} obj
 * @param {Array<string | symbol>} keys
 * @returns {Record<string | symbol, unknown>}
 */
export function exclude_from_object(obj, keys) {
	/** @type {Record<string | symbol, unknown>} */
	var result = {};

	for (var key in obj) {
		if (!keys.includes(key) && has_own_property.call(obj, key)) {
			if (key === '__proto__') {
				// Define an own data property so `__proto__` cannot invoke an inherited setter.
				define_property(result, key, {
					value: obj[key],
					writable: true,
					enumerable: true,
					configurable: true
				});
			} else {
				result[key] = obj[key];
			}
		}
	}

	for (var symbol of Object.getOwnPropertySymbols(obj)) {
		if (Object.propertyIsEnumerable.call(obj, symbol) && !keys.includes(symbol)) {
			result[symbol] = obj[symbol];
		}
	}

	return result;
}

/** @param {any} value */
export function to_property_key(value) {
	return typeof value === 'object' || typeof value === 'function'
		? Reflect.ownKeys({ [value]: 0 })[0]
		: value;
}

/**
 * Runs `value++` or `value--` on a value that is read and written through a function
 * @template {number | bigint} T
 * @param {(value?: T) => T} fn
 * @param {1 | -1} [d]
 * @returns {T}
 */
export function update_accessor(fn, d = 1) {
	var value = fn();
	var result = d === 1 ? value++ : value--;

	fn(value);

	// @ts-expect-error
	return result;
}

/**
 * Runs `++value` or `--value` on a value that is read and written through a function
 * @template {number | bigint} T
 * @param {(value?: T) => T} fn
 * @param {1 | -1} [d]
 * @returns {T}
 */
export function update_accessor_pre(fn, d = 1) {
	var value = fn();

	if (d === 1) value++;
	else value--;

	fn(value);
	return value;
}
