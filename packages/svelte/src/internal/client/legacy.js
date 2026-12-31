/** @import { Value } from '#client' */
import { derived } from './reactivity/deriveds.js';
import { internal_set } from './reactivity/sources.js';
import { active_reaction, get, untrack, untracking } from './runtime.js';

/**
 * @type {Set<Value> | null}
 * @deprecated
 */
export let captured_signals = null;

/**
 * Capture an array of all the signals that are read when `fn` is called
 * @template T
 * @param {() => T} fn
 */
function capture_signals(fn) {
	var previous_captured_signals = captured_signals;

	try {
		captured_signals = new Set();

		untrack(fn);

		if (previous_captured_signals !== null) {
			for (var signal of captured_signals) {
				previous_captured_signals.add(signal);
			}
		}

		return captured_signals;
	} finally {
		captured_signals = previous_captured_signals;
	}
}

/**
 * Invokes a function and captures all signals that are read during the invocation,
 * then invalidates them.
 * @param {() => any} fn
 * @deprecated
 */
export function invalidate_inner_signals(fn) {
	for (var signal of capture_signals(fn)) {
		internal_set(signal, signal.v);
	}
}

/**
 * Reads the object (or the key) that is about to be mutated in legacy mode. The mutation
 * invalidates the sources that it was read from, so an effect that causes the mutation — by
 * writing to a binding, for example — must not depend on them, or it would loop. It depends
 * on the result instead, so that it only runs again if there is something else to mutate
 * @template T
 * @param {() => T} fn
 * @returns {T}
 */
export function mutation_target(fn) {
	if (active_reaction === null || untracking) return fn();

	const signal = derived(fn);

	// `fn` belongs to a legacy component, where deriveds are allowed to have side effects,
	// even if the component whose effect we're in uses runes
	signal.ctx = null;

	return get(signal);
}
