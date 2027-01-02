import { lifecycle_outside_component, missing_context } from './errors.js';

/**
 * @template T
 * @param {(key: object) => T} get_context
 * @param {(key: object, context: T) => T} set_context
 * @param {(key: object) => boolean} has_context
 * @returns {[() => T, (context: T) => T, () => boolean]}
 */
export function create_context(get_context, set_context, has_context) {
	const key = {};

	return [
		() => {
			if (!has_context(key)) {
				missing_context();
			}

			return get_context(key);
		},
		(context) => set_context(key, context),
		() => has_context(key)
	];
}

/**
 * @typedef {{ p: Context | null, c: Map<unknown, unknown> | null }} Context
 */

// Only these maps inherit from their parents. A map passed to mount/render or
// returned by getAllContexts is complete, even if a key has been deleted.
class LocalMap extends Map {}

/**
 * @param {Context | null} context
 * @param {string} name
 */
function require_context(context, name) {
	if (context === null) {
		lifecycle_outside_component({ name });
	}

	return context;
}

/**
 * @param {Context | null} context
 * @param {unknown} key
 * @param {string} name
 */
export function find_context_map(context, key, name) {
	context = require_context(context, name);

	while (context !== null) {
		const map = context.c;
		if (map !== null) {
			if (map.has(key)) return map;
			if (!(map instanceof LocalMap)) break;
		}
		context = context.p;
	}
}

/** @param {Context | null} context */
export function get_local_context_map(context) {
	return (require_context(context, 'setContext').c ??= new LocalMap());
}

/** @param {Context | null} context */
export function get_all_contexts(context) {
	const current = require_context(context, 'getAllContexts');
	if (current.c !== null && !(current.c instanceof LocalMap)) return current.c;

	const maps = [];
	while (context !== null) {
		if (context.c !== null) {
			maps.push(context.c);
			if (!(context.c instanceof LocalMap)) break;
		}
		context = context.p;
	}

	// Apply ancestors first so that overrides keep the original insertion order.
	const merged = new Map(maps.pop());
	for (let i = maps.length - 1; i >= 0; i--) {
		for (const [key, value] of maps[i]) {
			merged.set(key, value);
		}
	}

	return (current.c = merged);
}

/**
 * Run synchronous iterator operations in the component's context without
 * leaving it active during the implicit awaits in `for await...of`.
 * @param {Iterable<any> | AsyncIterable<any>} iterable
 * @param {() => void} restore
 * @param {() => void} unsave
 */
export function for_await(iterable, restore, unsave) {
	var async_iterator = /** @type {AsyncIterable<any>} */ (iterable)[Symbol.asyncIterator];
	var iterator =
		async_iterator == null
			? /** @type {Iterable<any>} */ (iterable)[Symbol.iterator]()
			: Reflect.apply(async_iterator, iterable, []);
	var next = iterator.next;

	/** @param {Function} method */
	function step(method) {
		restore();
		try {
			var result = Reflect.apply(method, iterator, []);
			// Read thenable getters before clearing context. Native async iterators
			// await the result, whereas sync iterators await only its value.
			if (async_iterator != null) return Promise.resolve(result);
			if (Object(result) !== result) throw new TypeError('Iterator result is not an object');
			return { done: result.done, value: Promise.resolve(result.value) };
		} finally {
			unsave();
		}
	}

	return {
		[async_iterator == null ? Symbol.iterator : Symbol.asyncIterator]() {
			return this;
		},
		next() {
			return step(next);
		},
		// Only look up `return` when closing the iterator, not on normal completion.
		get return() {
			restore();
			try {
				const close = iterator.return;
				return close == null ? undefined : () => step(close);
			} finally {
				unsave();
			}
		}
	};
}
