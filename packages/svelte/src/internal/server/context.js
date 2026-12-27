/** @import { SSRContext } from '#server' */
import { DEV } from 'esm-env';
import {
	create_context,
	find_context_map,
	get_all_contexts,
	get_local_context_map
} from '../shared/context.js';
import * as e from './errors.js';

/** @type {SSRContext | null} */
export var ssr_context = null;

/** `true` between a `save` thunk restoring `ssr_context` and the end of that synchronous segment */
var restored = false;

/** @param {SSRContext | null} v */
export function set_ssr_context(v) {
	ssr_context = v;
}

/**
 * Run `fn` with `context` active (and `restored = false` so inner `$.save` calls
 * cannot consume an outer segment's `restored` flag), then restore the previous state.
 * @template T
 * @param {SSRContext | null} context
 * @param {() => T} fn
 * @returns {T}
 */
export function with_ssr_context(context, fn) {
	var previous_context = ssr_context;
	var previous_restored = restored;
	ssr_context = context;
	restored = false;

	try {
		return fn();
	} finally {
		ssr_context = previous_context;
		restored = previous_restored;
	}
}

/**
 * @template T
 * @returns {[() => T, (context: T) => T, () => boolean]}
 * @since 5.40.0
 */
export function createContext() {
	return /** @type {[() => T, (context: T) => T, () => boolean]} */ (
		create_context(getContext, setContext, hasContext)
	);
}

function get_context() {
	let context = ssr_context;
	if (DEV) {
		// Skip push_element frames — they share their parent's renderer and context map.
		while (context !== null && context.p?.r === context.r) {
			context = context.p;
		}
	}
	return context;
}

/**
 * @template T
 * @param {any} key
 * @returns {T}
 */
export function getContext(key) {
	return /** @type {T} */ (find_context_map(get_context(), key, 'getContext')?.get(key));
}

/**
 * @template T
 * @param {any} key
 * @param {T} context
 * @returns {T}
 */
export function setContext(key, context) {
	const context_map = get_local_context_map(get_context());

	if (/** @type {SSRContext} */ (ssr_context).i) {
		e.set_context_after_init();
	}

	context_map.set(key, context);
	return context;
}

/**
 * @param {any} key
 * @returns {boolean}
 */
export function hasContext(key) {
	return find_context_map(get_context(), key, 'hasContext') !== undefined;
}

/** @returns {Map<any, any>} */
export function getAllContexts() {
	return get_all_contexts(get_context());
}

/**
 * @param {Function} [fn]
 */
export function push(fn) {
	ssr_context = { p: ssr_context, c: null, r: null, i: false };

	if (DEV) {
		ssr_context.function = fn;
		ssr_context.element = ssr_context.p?.element;
	}
}

export function pop() {
	ssr_context = /** @type {SSRContext} */ (ssr_context).p;
}

/**
 * Wraps an `await` expression in such a way that the component context that was
 * active before the expression evaluated can be reapplied afterwards —
 * `await a + b()` becomes `(await $.save(a))() + b()`, meaning `b()` will have access
 * to the context of its component.
 * @template T
 * @param {T | Promise<T>} value
 * @returns {Promise<() => T>}
 */
export async function save(value) {
	var previous_context = ssr_context;
	// `await` reads a thenable's `then` synchronously, which may read context,
	// so read it while `ssr_context` is still active
	var promise = Promise.resolve(value);
	// the context restored by an earlier `save` in this expression must not
	// outlive the synchronous segment that is about to end at this `await`
	unsave();

	try {
		var resolved = await promise;
	} catch (error) {
		// Restore context in the caller's continuation, before its catch/finally runs.
		return () => {
			ssr_context = previous_context;
			restored = true;
			throw error;
		};
	}

	return () => {
		ssr_context = previous_context;
		restored = true;
		return resolved;
	};
}

/** Capture context for the implicit awaits in a `for await` loop. */
export function save_context() {
	var context = ssr_context;

	return () => {
		// Getting the iterator can throw synchronously, before we suspend.
		if (ssr_context === null) {
			ssr_context = context;
			restored = true;
		}
	};
}

/**
 * Unset `ssr_context` if a `save` thunk restored it in the current synchronous segment,
 * so that a concurrent render or foreign microtask can never observe another render's context.
 */
export function unsave() {
	if (restored) {
		restored = false;
		ssr_context = null;
	}
}
