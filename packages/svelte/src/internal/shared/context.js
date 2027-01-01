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

/**
 * @param {Context} context
 * @returns {Map<unknown, unknown> | null}
 */
function get_parent_context(context) {
	let parent = context.p;
	while (parent !== null && parent.c === null) {
		parent = parent.p;
	}
	return parent?.c ?? null;
}

/**
 * @param {Context | null} context
 * @param {string} name
 * @returns {Map<unknown, unknown>}
 */
export function get_or_init_context_map(context, name) {
	if (context === null) {
		lifecycle_outside_component({ name });
	}

	return (context.c ??= new Map(get_parent_context(context) || undefined));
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
