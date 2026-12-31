/** @import { Readable, StartStopNotifier, Subscriber, Unsubscriber, Updater, Writable } from '../public.js' */
/** @import { Stores, StoresValues, SubscribeInvalidateTuple } from '../private.js' */
import { noop } from '../../internal/shared/utils.js';
import { safe_not_equal } from '../../internal/client/reactivity/equality.js';
import { subscribe_to_store } from '../utils.js';

/**
 * @type {Array<SubscribeInvalidateTuple<any> | any>}
 */
const subscriber_queue = [];

/**
 * Subscribers rolled back after a failed initial run. Their already-queued
 * calls must not run, without discarding updates for other subscribers.
 *
 * @type {WeakSet<SubscribeInvalidateTuple<any>>}
 */
const cancelled_subscribers = new WeakSet();

/**
 * While a derived store tears down a failed start, a retry subscribing to
 * that store must wait for the failed outer subscriber to be removed and
 * then start a fresh cycle, instead of receiving the current (possibly
 * uninitialized) value synchronously like an ordinary nested subscription.
 */
let deferring_failed_teardown = false;

/**
 * Creates a `Readable` store that allows reading by subscription.
 *
 * @template T
 * @param {T} [value] initial value
 * @param {StartStopNotifier<T>} [start]
 * @returns {Readable<T>}
 */
export function readable(value, start) {
	return {
		subscribe: writable(value, start).subscribe
	};
}

/**
 * Create a `Writable` store that allows both updating and reading by subscription.
 *
 * @template T
 * @param {T} [value] initial value
 * @param {StartStopNotifier<T>} [start]
 * @returns {Writable<T>}
 */
export function writable(value, start = noop) {
	/** @type {Unsubscriber | null} */
	let stop = null;

	let starting = false;

	/** @type {Set<SubscribeInvalidateTuple<T>>} */
	const subscribers = new Set();

	// Subscribers that have not yet received their initial value. Ordinary
	// nested subscriptions during `start` receive it synchronously and are
	// removed from this set; only deferred retries remain for activation.
	/** @type {Set<SubscribeInvalidateTuple<T>>} */
	const needs_initial = new Set();

	/**
	 * @param {T} new_value
	 * @returns {void}
	 */
	function set(new_value) {
		if (safe_not_equal(value, new_value)) {
			value = new_value;
			if (stop) {
				// store is ready
				const run_queue = !subscriber_queue.length;
				for (const subscriber of subscribers) {
					subscriber[1]();
					subscriber_queue.push(subscriber, value);
				}
				if (run_queue) {
					for (let i = 0; i < subscriber_queue.length; i += 2) {
						if (!cancelled_subscribers.has(subscriber_queue[i])) {
							subscriber_queue[i][0](subscriber_queue[i + 1]);
						}
					}
					subscriber_queue.length = 0;
				}
			}
		}
	}

	/**
	 * @param {Updater<T>} fn
	 * @returns {void}
	 */
	function update(fn) {
		set(fn(/** @type {T} */ (value)));
	}

	/**
	 * Remove a subscriber whose initial run failed. The caller never
	 * receives its unsubscribe function, so leaving it registered would
	 * leak it; cancelling it also prevents already-queued calls to it
	 * from running, without touching other subscribers' updates.
	 *
	 * @param {SubscribeInvalidateTuple<T>} subscriber
	 * @returns {void}
	 */
	function rollback(subscriber) {
		subscribers.delete(subscriber);
		needs_initial.delete(subscriber);
		cancelled_subscribers.add(subscriber);
	}

	/**
	 * Run the stop function if no subscribers remain, collecting (not
	 * throwing) a cleanup error so callers can preserve an earlier error.
	 *
	 * @returns {{ error: unknown } | null}
	 */
	function stop_if_idle() {
		if (subscribers.size !== 0 || !stop) {
			return null;
		}

		// Cleanup can start a new subscription with its own stop function.
		const cleanup = stop;
		stop = null;

		try {
			cleanup();
			return null;
		} catch (error) {
			return { error };
		}
	}

	/**
	 * Start the store, then deliver the initial value to subscribers that
	 * have not received it yet (the triggering subscriber and any deferred
	 * retry). Ordinary subscriptions made during `start` already received
	 * the current value synchronously, and subsequent writes reach them
	 * through the normal queue, so no update is skipped or duplicated.
	 *
	 * @param {SubscribeInvalidateTuple<T> | null} subscriber
	 * @returns {void}
	 */
	function activate(subscriber) {
		starting = true;

		try {
			stop = start(set, update) || noop;
		} catch (error) {
			starting = false;
			stop = null;

			if (subscriber) {
				rollback(subscriber);
			}

			// A retry that subscribed during failed-start teardown is
			// still waiting for its initial value. Give it a fresh cycle
			// now that the failed outer subscriber has been removed.
			if (needs_initial.size > 0) {
				try {
					activate(null);
				} catch {}
			}

			throw error;
		}

		starting = false;

		/** @type {unknown} */
		let first_error;
		let has_error = false;

		for (const current of [...needs_initial]) {
			if (!subscribers.has(current)) {
				continue;
			}

			try {
				current[0](/** @type {T} */ (value));
				needs_initial.delete(current);
			} catch (error) {
				rollback(current);

				if (!has_error) {
					has_error = true;
					first_error = error;
				}
			}
		}

		if (has_error && subscriber) {
			// The triggering caller never receives its unsubscribe
			// function when activation throws, so roll it back even if
			// the error came from another waiting subscriber.
			rollback(subscriber);
		}

		const cleanup_error = stop_if_idle();

		if (cleanup_error && !has_error) {
			has_error = true;
			first_error = cleanup_error.error;
		}

		if (has_error) {
			throw first_error;
		}
	}

	/**
	 * @param {Subscriber<T>} run
	 * @param {() => void} [invalidate]
	 * @returns {Unsubscriber}
	 */
	function subscribe(run, invalidate = noop) {
		/** @type {SubscribeInvalidateTuple<T>} */
		const subscriber = [run, invalidate];
		subscribers.add(subscriber);
		needs_initial.add(subscriber);

		const unsubscribe = () => {
			subscribers.delete(subscriber);
			needs_initial.delete(subscriber);

			const cleanup_error = stop_if_idle();

			if (cleanup_error) {
				throw cleanup_error.error;
			}
		};

		if (starting && deferring_failed_teardown) {
			// Retry during a derived store's failed-start teardown: wait
			// for the failed outer subscriber to be removed, then the
			// activation error path starts a fresh cycle for this
			// subscriber instead of delivering an uninitialized value.
			return unsubscribe;
		}

		if (!stop && !starting) {
			activate(subscriber);
			return unsubscribe;
		}

		// Active store, or an ordinary nested subscription during `start`:
		// deliver the current value synchronously, per the store contract.
		try {
			run(/** @type {T} */ (value));
			needs_initial.delete(subscriber);
		} catch (error) {
			rollback(subscriber);
			stop_if_idle();
			throw error;
		}

		return unsubscribe;
	}

	return { set, update, subscribe };
}

/**
 * Derived value store by synchronizing one or more readable stores and
 * applying an aggregation function over its input values.
 *
 * @template {Stores} S
 * @template T
 * @overload
 * @param {S} stores
 * @param {(values: StoresValues<S>, set: (value: T) => void, update: (fn: Updater<T>) => void) => Unsubscriber | void} fn
 * @param {T} [initial_value]
 * @returns {Readable<T>}
 */
/**
 * Derived value store by synchronizing one or more readable stores and
 * applying an aggregation function over its input values.
 *
 * @template {Stores} S
 * @template T
 * @overload
 * @param {S} stores
 * @param {(values: StoresValues<S>) => T} fn
 * @param {T} [initial_value]
 * @returns {Readable<T>}
 */
/**
 * @template {Stores} S
 * @template T
 * @param {S} stores
 * @param {Function} fn
 * @param {T} [initial_value]
 * @returns {Readable<T>}
 */
export function derived(stores, fn, initial_value) {
	const single = !Array.isArray(stores);
	/** @type {Array<Readable<any>>} */
	const stores_array = single ? [stores] : stores;
	if (!stores_array.every(Boolean)) {
		throw new Error('derived() expects stores as input, got a falsy value');
	}
	const auto = fn.length < 2;
	return readable(initial_value, (set, update) => {
		let started = false;
		/** @type {T[]} */
		const values = [];
		let pending = 0;
		let cleanup = noop;
		const sync = () => {
			if (pending) {
				return;
			}
			cleanup();
			const result = fn(single ? values[0] : values, set, update);
			if (auto) {
				set(result);
			} else {
				cleanup = typeof result === 'function' ? result : noop;
			}
		};
		/** @type {Unsubscriber[]} */
		const unsubscribers = [];

		// Shared by failed-start rollback and normal unsubscribe: mark the
		// instance stopped before calling user code, and attempt every
		// input teardown and the mapper cleanup even if one throws. The
		// first teardown error is rethrown so normal unsubscribe does not
		// swallow it; rollback catches it to preserve the original error.
		/**
		 * @param {boolean} [failed_start]
		 */
		const teardown = (failed_start = false) => {
			// Callbacks can still happen despite having unsubscribed: they
			// might already be placed in the queue which doesn't know it
			// should no longer invoke this derived store.
			started = false;

			// Input cleanup can trigger a retry subscribing to this store.
			// During failed-start teardown that retry must be deferred
			// until the failed outer subscriber has been removed.
			const previous_deferring = deferring_failed_teardown;
			deferring_failed_teardown = failed_start;

			/** @type {unknown} */
			let first_error;
			let has_error = false;

			for (const unsubscribe of unsubscribers) {
				try {
					unsubscribe();
				} catch (error) {
					if (!has_error) {
						has_error = true;
						first_error = error;
					}
				}
			}

			const mapper_cleanup = cleanup;
			cleanup = noop;

			try {
				mapper_cleanup();
			} catch (error) {
				if (!has_error) {
					has_error = true;
					first_error = error;
				}
			}

			deferring_failed_teardown = previous_deferring;

			if (has_error) {
				throw first_error;
			}
		};

		try {
			stores_array.forEach((store, i) => {
				let dirty = false;

				unsubscribers.push(
					subscribe_to_store(
						store,
						(value) => {
							values[i] = value;

							if (dirty) {
								dirty = false;
								pending -= 1;
							}

							if (started) {
								sync();
							}
						},
						() => {
							if (!dirty) {
								dirty = true;
								pending += 1;
							}
						}
					)
				);
			});

			started = true;
			sync();
		} catch (error) {
			// `stop` is never returned if subscribing to an input or the initial
			// `sync()` throws, so release the input subscriptions already
			// acquired — otherwise a retry would leak duplicates. Preserve
			// the original error if teardown throws as well.
			try {
				teardown(true);
			} catch {}

			throw error;
		}

		return () => teardown();
	});
}

/**
 * Takes a store and returns a new one derived from the old one that is readable.
 *
 * @template T
 * @param {Readable<T>} store  - store to make readonly
 * @returns {Readable<T>}
 */
export function readonly(store) {
	return {
		// @ts-expect-error TODO i suspect the bind is unnecessary
		subscribe: store.subscribe.bind(store)
	};
}

/**
 * Get the current value from a store by subscribing and immediately unsubscribing.
 *
 * @template T
 * @param {Readable<T>} store
 * @returns {T}
 */
export function get(store) {
	let value;
	subscribe_to_store(store, (_) => (value = _))();
	// @ts-expect-error
	return value;
}
