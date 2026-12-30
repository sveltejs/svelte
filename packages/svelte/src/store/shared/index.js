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

	// Subscribers still waiting for their initial value during activation.
	// Updates skip them in `set` — activation delivers the initial value
	// first, then the latest value, instead of the update twice.
	/** @type {Set<SubscribeInvalidateTuple<T>> | null} */
	let pending_initial = null;
	let pending_initial_changed = false;

	// Bumped on every accepted `set`, so activation can tell whether the
	// store changed during a subscriber's initial delivery without
	// comparing values — `NaN !== NaN` would drop a catch-up delivery,
	// and a mutated same-reference object would duplicate one.
	let version = 0;

	/**
	 * @param {T} new_value
	 * @returns {void}
	 */
	function set(new_value) {
		if (safe_not_equal(value, new_value)) {
			value = new_value;
			version += 1;
			if (stop) {
				// store is ready
				const run_queue = !subscriber_queue.length;
				for (const subscriber of subscribers) {
					if (pending_initial?.has(subscriber)) {
						pending_initial_changed = true;
						continue;
					}
					subscriber[1]();
					subscriber_queue.push(subscriber, value);
				}
				if (run_queue) {
					for (let i = 0; i < subscriber_queue.length; i += 2) {
						subscriber_queue[i][0](subscriber_queue[i + 1]);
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
	 * Start the store and deliver the initial value to `subscriber` (if any)
	 * and to subscribers that registered reentrantly while `start` was
	 * running. The triggering subscriber is only added once `start` has
	 * succeeded, so if `start` throws — including from a derived store
	 * tearing down its inputs — a retry subscribed from that teardown sees
	 * an inactive store and can start a fresh cycle instead of being left
	 * registered with `stop === null`.
	 *
	 * @param {SubscribeInvalidateTuple<T> | null} subscriber
	 * @returns {void}
	 */
	function activate(subscriber) {
		const pending = new Set(subscribers);
		starting = true;

		try {
			stop = start(set, update) || noop;
		} catch (error) {
			starting = false;
			stop = null;

			// Subscribers that were waiting on this attempt never received a
			// value and cannot be activated by it. Keep only subscriptions
			// made during the failed attempt (e.g. a reconnect from input
			// teardown) and give them a fresh cycle.
			for (const waiting of pending) {
				subscribers.delete(waiting);
			}

			if (subscribers.size > 0) {
				try {
					activate(null);
				} catch {}
			}

			throw error;
		}

		starting = false;

		if (subscriber) {
			subscribers.add(subscriber);
		}

		/** @type {unknown} */
		let first_error;
		let has_error = false;

		const deliver = subscriber ? [subscriber, ...subscribers] : [...subscribers];
		const initial_value = value;
		const pending_delivery = new Set(deliver);
		const previous_pending = pending_initial;
		const previous_changed = pending_initial_changed;
		pending_initial = pending_delivery;
		pending_initial_changed = false;

		for (const current of pending_delivery) {
			if (!subscribers.has(current)) {
				continue;
			}

			pending_delivery.delete(current);
			const changed_before = pending_initial_changed;
			const version_before = version;

			try {
				current[0](/** @type {T} */ (initial_value));

				// The store may have been updated while delivering to an
				// earlier subscriber; `set` skipped this one, so deliver
				// the latest value now, after its initial value. If this
				// subscriber updated the store itself, the queue already
				// delivered that value.
				if (subscribers.has(current) && changed_before && version === version_before) {
					current[1]();
					current[0](/** @type {T} */ (value));
				}
			} catch (error) {
				// The caller never receives the unsubscribe function for a
				// subscriber whose initial run throws, so roll it back
				// instead of leaking it.
				subscribers.delete(current);

				if (!has_error) {
					has_error = true;
					first_error = error;
				}
			}
		}

		pending_initial = previous_pending;
		pending_initial_changed = previous_changed;

		if (has_error && subscriber) {
			// Activation failed, so the triggering caller never receives
			// its unsubscribe function either — roll it back even if the
			// error came from a subscriber registered during `start`.
			subscribers.delete(subscriber);
		}

		if (subscribers.size === 0 && stop) {
			const cleanup = stop;
			stop = null;

			try {
				cleanup();
			} catch (error) {
				if (!has_error) {
					has_error = true;
					first_error = error;
				}
			}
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

		const unsubscribe = () => {
			subscribers.delete(subscriber);

			if (subscribers.size === 0 && stop) {
				// Cleanup can start a new subscription with its own stop function.
				const cleanup = stop;
				stop = null;
				cleanup();
			}
		};

		if (starting) {
			// `start` is already running for another subscriber. Register
			// now and let that activation deliver the initial value, rather
			// than running with a possibly uninitialized value.
			subscribers.add(subscriber);
			return unsubscribe;
		}

		if (!stop) {
			activate(subscriber);
			return unsubscribe;
		}

		subscribers.add(subscriber);

		try {
			run(/** @type {T} */ (value));
		} catch (error) {
			// Roll back the subscription instead of leaking it. Preserve
			// the original error if cleanup throws as well.
			try {
				unsubscribe();
			} catch {}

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
		const teardown = () => {
			// Callbacks can still happen despite having unsubscribed: they
			// might already be placed in the queue which doesn't know it
			// should no longer invoke this derived store.
			started = false;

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
				teardown();
			} catch {}

			throw error;
		}

		return teardown;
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
