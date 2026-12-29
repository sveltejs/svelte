/** @import { Effect } from '#client' */
import { UNINITIALIZED } from '../../../constants.js';
import { snapshot } from '../../shared/clone.js';
import { DIRTY, MAYBE_DIRTY } from '#client/constants';
import { set_signal_status } from '../reactivity/status.js';
import { eager_effect, render_effect, validate_effect } from '../reactivity/effects.js';
import { in_real_world } from '../reactivity/batch.js';
import { is_dirty, untrack, update_effect } from '../runtime.js';
import { get_error } from '../../shared/dev.js';

/**
 * `$inspect` effects invalidated by a write, which run synchronously to preserve the stack trace
 * @type {Set<Effect>}
 */
export let inspect_effects = new Set();

let deferred = 0;

/**
 * Wrap a function that writes to several sources, so that `$inspect` runs once they have all changed
 * @template {(this: any, ...args: any[]) => any} T
 * @param {T} fn
 * @returns {T}
 */
export function inspect_once(fn) {
	return /** @type {T} */ (
		function (...args) {
			deferred++;

			try {
				return fn.apply(this, args);
			} finally {
				deferred--;
				flush_inspect_effects();
			}
		}
	);
}

export function flush_inspect_effects() {
	if (deferred > 0 || inspect_effects.size === 0) return;

	// Take the queue, so that a write made by one of these effects only flushes what it invalidated
	var effects = inspect_effects;
	inspect_effects = new Set();

	/** @type {unknown[]} */
	var errors = [];

	// $inspect runs in the real world, not in the view of a batch
	in_real_world(() => {
		for (const effect of effects) {
			// A nested flush can clear an effect's status without running it, so check it again
			if ((effect.f & (DIRTY | MAYBE_DIRTY)) === 0) {
				set_signal_status(effect, MAYBE_DIRTY);
			}

			let dirty;

			try {
				dirty = is_dirty(effect);
			} catch {
				// Dirty-checking can evaluate derived dependencies and throw in cases where
				// parent effects are about to destroy this effect. Run the effect so
				// its own error handling can deal with transient failures.
				dirty = true;
			}

			if (dirty) {
				try {
					update_effect(effect);
				} catch (error) {
					// A callback that throws shouldn't prevent the others from running
					errors.push(error);
				}
			}
		}
	});

	if (errors.length > 0) throw errors[0];
}

/**
 * @param {() => any[]} get_value
 * @param {Function} inspector
 * @param {boolean} show_stack
 */
export function inspect(get_value, inspector, show_stack = false) {
	validate_effect('$inspect');

	let initial = true;
	let error = /** @type {any} */ (UNINITIALIZED);

	// Inspect effects runs synchronously so that we can capture useful
	// stack traces. As a consequence, reading the value might result
	// in an error (an `$inspect(object.property)` will run before the
	// `{#if object}...{/if}` that contains it)
	eager_effect(() => {
		error = UNINITIALIZED;

		try {
			var value = get_value();
		} catch (e) {
			error = e;
			return;
		}

		var snap = snapshot(value, true, true);
		untrack(() => {
			if (show_stack) {
				inspector(...snap);

				if (!initial) {
					const stack = get_error('$inspect(...)');
					if (stack) {
						// eslint-disable-next-line no-console
						console.groupCollapsed('stack trace');
						// eslint-disable-next-line no-console
						console.log(stack);
						// eslint-disable-next-line no-console
						console.groupEnd();
					}
				}
			} else {
				inspector(initial ? 'init' : 'update', ...snap);
			}
		});

		initial = false;
	});

	// If an error occurs, we store it (along with its stack trace).
	// If the render effect subsequently runs, we log the error,
	// but if it doesn't run it's because the `$inspect` was
	// destroyed, meaning we don't need to bother
	render_effect(() => {
		try {
			// call `get_value` so that this runs alongside the inspect effect
			get_value();
		} catch {
			// ignore
		}

		if (error !== UNINITIALIZED) {
			// eslint-disable-next-line no-console
			console.error(error);
			error = UNINITIALIZED;
		}
	});
}
