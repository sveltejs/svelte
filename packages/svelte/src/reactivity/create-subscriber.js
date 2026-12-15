/** @import { Derived } from '#client' */
import { CONNECTED } from '#client/constants';
import { async_mode_flag } from '../internal/flags/index.js';
import { unowned_derived } from '../internal/client/reactivity/deriveds.js';
import { active_reaction, get, untrack } from '../internal/client/runtime.js';
import { effect_tracking, render_effect } from '../internal/client/reactivity/effects.js';
import { source, increment } from '../internal/client/reactivity/sources.js';
import { tag } from '../internal/client/dev/tracing.js';
import { noop } from '../internal/shared/utils.js';
import { DEV } from 'esm-env';
import { queue_micro_task } from '../internal/client/dom/task.js';

/**
 * Returns a `subscribe` function that integrates external event-based systems with Svelte's reactivity.
 * It's particularly useful for integrating with web APIs like `MediaQuery`, `IntersectionObserver`, or `WebSocket`.
 *
 * If `subscribe` is called inside an effect (including indirectly, for example inside a getter),
 * the `start` callback will be called with an `update` function. Whenever `update` is called, the effect re-runs.
 *
 * If `start` returns a cleanup function, it will be called when the effect is destroyed.
 *
 * If `subscribe` is called in multiple effects, `start` will only be called once as long as the effects
 * are active, and the returned teardown function will only be called when all effects are destroyed.
 *
 * It's best understood with an example. Here's an implementation of [`MediaQuery`](https://svelte.dev/docs/svelte/svelte-reactivity#MediaQuery):
 *
 * ```js
 * import { createSubscriber } from 'svelte/reactivity';
 * import { on } from 'svelte/events';
 *
 * export class MediaQuery {
 * 	#query;
 * 	#subscribe;
 *
 * 	constructor(query) {
 * 		this.#query = window.matchMedia(`(${query})`);
 *
 * 		this.#subscribe = createSubscriber((update) => {
 * 			// when the `change` event occurs, re-run any effects that read `this.current`
 * 			const off = on(this.#query, 'change', update);
 *
 * 			// stop listening when all the effects are destroyed
 * 			return () => off();
 * 		});
 * 	}
 *
 * 	get current() {
 * 		// This makes the getter reactive, if read in an effect
 * 		this.#subscribe();
 *
 * 		// Return the current state of the query, whether or not we're in an effect
 * 		return this.#query.matches;
 * 	}
 * }
 * ```
 * @param {(update: () => void) => (() => void) | void} start
 * @since 5.7.0
 */
export function createSubscriber(start) {
	let subscribers = 0;
	let version = source(0);
	/** @type {(() => void) | void} */
	let stop;

	if (DEV) {
		tag(version, 'createSubscriber version');
	}

	/** @type {Derived<void> | undefined} */
	let lifetime;

	function subscribe() {
		if (subscribers === 0) {
			try {
				stop = untrack(() => start(() => increment(version)));
			} catch (error) {
				// A failed start must not leave a permanently cached error in the lifetime derived.
				lifetime = undefined;
				throw error;
			}
		}

		subscribers++;

		return () => {
			// Allow an effect to resubscribe during the same flush without restarting the subscription.
			queue_micro_task(() => {
				if (--subscribers === 0) {
					stop?.();
					stop = undefined;
					// A disconnected derived must re-read the value when it reconnects.
					increment(version);
				}
			});
		};
	}

	return () => {
		if (!effect_tracking()) return;

		get(version);

		if (!async_mode_flag) {
			render_effect(subscribe);
			return;
		}

		// A fork can re-run the same effect with different dependencies. Let the graph
		// keep the subscription alive until the last run that read it goes away.
		const d = (lifetime ??= unowned_derived(() => {
			render_effect(subscribe);
		}));

		// A disconnected derived records dependencies but doesn't keep them alive.
		// Give it a reader of its own until it connects or is destroyed.
		if (active_reaction !== null && (active_reaction.f & CONNECTED) === 0) {
			render_effect(() => {
				get(d);
				return noop;
			});
		}

		get(d);
	};
}
