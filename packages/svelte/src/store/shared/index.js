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
 * How many store `start` notifiers are currently on the stack. A cleanup
 * triggered while a failed start is unwinding must not run until the
 * outermost subscribe has unwound: it can signal a reconnect that
 * resubscribes to an outer derived store which is still starting, and
 * that retry would join the doomed cycle, receive an uninitialized
 * value and be left with no active input subscription. Deferring the
 * cleanup until the chain has unwound lets the retry start a fresh
 * cycle synchronously instead. Ordinary nested subscriptions during
 * `start` are unaffected.
 */
let start_depth = 0;
let unwinding_failed_start = 0;
let flushing_deferred_cleanups = false;

/** @type {Unsubscriber[]} */
const deferred_cleanups = [];

function flush_deferred_cleanups() {
	if (flushing_deferred_cleanups) {
		return;
	}

	flushing_deferred_cleanups = true;

	try {
		while (deferred_cleanups.length) {
			try {
				/** @type {Unsubscriber} */ (deferred_cleanups.shift())();
			} catch {
				// these cleanups were deferred from a failed start whose
				// original error takes precedence
			}
		}
	} finally {
		flushing_deferred_cleanups = false;
	}
}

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
	return create_writable(value, start);
}

/**
 * @template T
 * @param {T} [value] initial value
 * @param {(set: (value: T) => void, update: (fn: Updater<T>) => void, on_start_failure?: (cleanup: Unsubscriber) => void) => Unsubscriber | void} [start]
 * @param {boolean} [internal] whether `start` may register cleanup to run
 * if it throws, after the failed subscriber has been rolled back
 * @returns {Writable<T>}
 */
function create_writable(value, start = noop, internal = false) {
	/** @type {Unsubscriber | null} */
	let stop = null;

	let starting = false;

	/** @type {Set<SubscribeInvalidateTuple<T>>} */
	const subscribers = new Set();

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
				let errored = false;
				let first_error;

				try {
					for (const subscriber of subscribers) {
						try {
							subscriber[1]();
						} catch (error) {
							if (!errored) first_error = error;
							errored = true;
						}
						subscriber_queue.push(subscriber, value);
					}
					if (run_queue) {
						for (let i = 0; i < subscriber_queue.length; i += 2) {
							try {
								subscriber_queue[i][0](subscriber_queue[i + 1]);
							} catch (error) {
								if (!errored) first_error = error;
								errored = true;
							}
						}
					}
				} finally {
					if (run_queue) subscriber_queue.length = 0;
				}

				if (errored) throw first_error;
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
	 * leak it. Replacing its callback also cancels any already-queued
	 * calls to it, without touching other subscribers' updates.
	 *
	 * @param {SubscribeInvalidateTuple<T>} subscriber
	 * @returns {void}
	 */
	function rollback(subscriber) {
		subscribers.delete(subscriber);
		subscriber[0] = noop;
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

		if (unwinding_failed_start && start_depth) {
			deferred_cleanups.push(cleanup);
			return null;
		}

		try {
			cleanup();
			return null;
		} catch (error) {
			return { error };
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

		const unsubscribe = () => {
			subscribers.delete(subscriber);

			const cleanup_error = stop_if_idle();

			if (cleanup_error) {
				throw cleanup_error.error;
			}
		};

		if (!stop && !starting) {
			starting = true;
			start_depth += 1;

			/** @type {{ current: Unsubscriber | null }} */
			const start_failure_cleanup = { current: null };

			try {
				stop =
					(internal
						? start(set, update, (cleanup) => {
								start_failure_cleanup.current = cleanup;
							})
						: start(set, update)) || noop;
			} catch (error) {
				starting = false;
				stop = null;
				start_depth -= 1;

				// Remove the failed subscriber and reset startup state
				// before running partial-start cleanup (a derived store
				// tearing down its inputs), so a retry triggered by that
				// cleanup starts a fresh cycle synchronously instead of
				// receiving an uninitialized value. Stop cleanups
				// triggered by the teardown are deferred until the
				// outermost subscribe has unwound, for the same reason.
				// Preserve the original error if cleanup throws as well.
				unwinding_failed_start += 1;

				try {
					rollback(subscriber);

					if (start_failure_cleanup.current) {
						try {
							start_failure_cleanup.current();
						} catch {}
					}
				} finally {
					unwinding_failed_start -= 1;
				}

				if (!start_depth) {
					flush_deferred_cleanups();
				}

				throw error;
			}

			starting = false;
			start_depth -= 1;
		}

		// Active store, or an ordinary nested subscription during `start`:
		// deliver the current value synchronously, per the store contract.
		try {
			run(/** @type {T} */ (value));
		} catch (error) {
			unwinding_failed_start += 1;

			try {
				rollback(subscriber);
				stop_if_idle();
			} finally {
				unwinding_failed_start -= 1;
			}

			if (!start_depth) {
				flush_deferred_cleanups();
			}

			throw error;
		}

		if (!start_depth) {
			flush_deferred_cleanups();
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
	return {
		subscribe: create_writable(
			initial_value,
			(set, update, on_start_failure) => {
				let started = false;
				/** @type {T[]} */
				const values = [];
				let pending = 0;
				let cleanup = noop;
				const sync = () => {
					if (pending) {
						return;
					}
					// clear before invoking, so a recomputation that throws
					// cannot leave teardown to run the same cleanup again
					const previous_cleanup = cleanup;
					cleanup = noop;
					previous_cleanup();

					const result = fn(single ? values[0] : values, set, update);
					if (auto) {
						set(result);
					} else {
						cleanup = typeof result === 'function' ? result : noop;
					}
				};
				/** @type {Unsubscriber[]} */
				const unsubscribers = [];

				// Shared by failed-start rollback and normal unsubscribe:
				// mark the instance stopped before calling user code, and
				// attempt every input teardown and the mapper cleanup even
				// if one throws. The first teardown error is rethrown so
				// normal unsubscribe does not swallow it; failed-start
				// rollback catches it to preserve the original error.
				const teardown = () => {
					// Callbacks can still happen despite having
					// unsubscribed: they might already be placed in the
					// queue which doesn't know it should no longer invoke
					// this derived store.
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

				// If subscribing to an input or the initial `sync()`
				// throws, `stop` is never returned, so the writable runs
				// this teardown after rolling back the failed subscriber
				// — otherwise a retry would leak duplicate input
				// subscriptions.
				/** @type {(cleanup: Unsubscriber) => void} */ (on_start_failure)(teardown);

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

				return teardown;
			},
			true
		).subscribe
	};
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
