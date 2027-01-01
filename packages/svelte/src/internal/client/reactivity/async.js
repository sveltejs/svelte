/** @import { Effect, Source, TemplateNode, Value } from '#client' */
import {
	DESTROYED,
	DIRTY,
	EFFECT_OFFSCREEN,
	EFFECT_PRESERVED,
	EFFECT_TRANSPARENT,
	INERT,
	STALE_REACTION
} from '#client/constants';
import { DEV } from 'esm-env';
import {
	component_context,
	dev_stack,
	is_runes,
	set_component_context,
	set_dev_stack
} from '../context.js';
import {
	current_renderer,
	pop_renderer,
	push_renderer,
	set_renderer
} from '../custom-renderer/state.js';
import { async_mode_flag, custom_renderers_flag } from '../../flags/index.js';
import { invoke_error_boundary } from '../error-handling.js';
import { hydrating, hydrating_data, set_hydrating_data } from '../dom/hydration.js';
import {
	active_effect,
	active_reaction,
	get,
	set_active_effect,
	set_active_reaction
} from '../runtime.js';
import { Batch, current_batch } from './batch.js';
import {
	reactivity_loss_tracker,
	derived,
	derived_safe_equal,
	set_reactivity_loss_tracker,
	async_expression,
	is_uninitialized
} from './deriveds.js';
import { async_effect, block, branch, destroy_effect, resume_effect } from './effects.js';
import { set_signal_status } from './status.js';

/**
 * @param {Blocker[]} blockers
 * @param {Array<() => any>} sync
 * @param {Array<() => Promise<any>>} async
 * @param {(values: Value[], target?: TemplateNode) => any} fn
 * @param {() => { target: TemplateNode, commit: () => void }} [create_offscreen]
 */
export function flatten(blockers, sync, async, fn, create_offscreen) {
	var parent = /** @type {Effect} */ (active_effect);
	var deriveds = sync.map(is_runes() ? derived : derived_safe_equal);

	if (DEV) {
		deriveds.forEach((d, i) => {
			// TODO this is kinda useful for debugging but a lousy implementation —
			// maybe the compiler could pass through the template string
			d.label = sync[i]
				.toString()
				.replace('() => ', '')
				.replaceAll('$.eager(() => ', '$state.eager(')
				.replace(/\$\.get\((.+?)\)/g, (_, id) => id);
		});
	}

	if (!async_mode_flag) {
		fn(deriveds);
		return;
	}

	// Filter out already-settled blockers - no need to wait for them
	var pending = blockers.filter((b) => !b.settled);

	if (pending.length > 0) {
		var restore = capture(hydrating || hydrating_data);
		var p = pending.length === 1 ? pending[0].promise : Promise.all(pending.map((b) => b.promise));
		var settled = false;
		/** @type {Set<Batch>} */
		var waiters = new Set();

		var ready = p.then(() => {
			settled = true;

			if ((parent.f & DESTROYED) !== 0) {
				return;
			}

			// Keep the caller's context, but use the script's batch to read its first values.
			restore(pending[0].run.get_batch());

			try {
				run();
			} catch (error) {
				invoke_error_boundary(error, parent);
			} finally {
				unset_context();
			}
		});

		async_effect(() => {
			if (settled) return;
			var self = /** @type {Effect} */ (active_effect);
			var batch = merge_target(/** @type {Batch} */ (current_batch));
			if (waiters.has(batch)) return;
			waiters.add(batch);
			var decrement_pending = increment_pending();
			batch.oncommit(() => {
				if (!settled) self.dv = null;
			});
			ready.finally(decrement_pending);
		});
	} else {
		run();
	}

	function run() {
		if (blockers.some((b) => b.failed)) return;

		if (async.length === 0 && (parent.f & INERT) === 0) {
			fn(deriveds);
			return;
		}

		var signals = async.map((fn) => async_expression(fn));

		/** @type {Effect | null} */
		var effect = null;

		/** @type {(() => void) | null} */
		var commit_offscreen = null;

		/** @type {Set<Batch> | null} */
		var batches = null;

		/** @type {Effect} */
		var block_effect;

		/** @param {Batch} batch */
		function discard(batch) {
			if (batches === null) return;

			for (const b of batches) {
				if (b === batch || !b.linked) batches.delete(b);
			}

			if (batches.size === 0) {
				if (effect !== null && (effect.f & EFFECT_OFFSCREEN) !== 0) {
					destroy_effect(effect);
					effect = null;
					commit_offscreen = null;
				}

				if (effect === null && (block_effect.f & DESTROYED) === 0) {
					block_effect.dv = null;
					set_signal_status(block_effect, DIRTY);
				}
			}
		}

		/** @param {Batch} batch */
		function commit(batch) {
			if ((block_effect.f & DESTROYED) !== 0 || !batches?.has(batch)) {
				return;
			}

			if ((block_effect.f & INERT) !== 0 || batch.is_skipped(block_effect)) {
				block_effect.dv = null;
				set_signal_status(block_effect, DIRTY);
				discard(batch);
				return;
			}

			batches.clear();

			if (effect !== null) {
				if ((effect.f & EFFECT_OFFSCREEN) !== 0) {
					commit_offscreen?.();
					commit_offscreen = null;
					effect.f &= ~EFFECT_OFFSCREEN;
					resume_effect(effect);
				}
			} else {
				var previous_effect = active_effect;
				var previous_ctx = component_context;
				var previous_renderer = custom_renderers_flag ? push_renderer(block_effect.r) : null;

				set_active_effect(block_effect);
				set_component_context(block_effect.ctx);
				Batch.ensure();

				try {
					effect = branch(() => {
						try {
							fn([...deriveds, ...signals]);
						} catch (error) {
							invoke_error_boundary(error, parent);
						}
					});
				} finally {
					set_active_effect(previous_effect);
					set_component_context(previous_ctx);
					if (custom_renderers_flag) pop_renderer(previous_renderer);
				}
			}
		}

		block_effect = block(() => {
			for (var s of signals) {
				if (is_uninitialized(s)) {
					get(s);
					return;
				}
			}

			var self = /** @type {Effect} */ (active_effect);
			var batch = /** @type {Batch} */ (current_batch);

			if (effect !== null && (effect.f & EFFECT_OFFSCREEN) === 0) {
				batch.revalidate_branch(effect);
				return;
			}

			if ((self.f & INERT) !== 0) {
				if (batch.is_skipped(self)) {
					self.dv = null;
					set_signal_status(self, DIRTY);
					return;
				}

				(batches ??= new Set()).add(batch);
				batch.oncommit(commit, self);
				batch.ondiscard(discard);

				if (effect !== null) {
					batch.unskip_effect(effect);
				} else if (create_offscreen !== undefined) {
					var offscreen = create_offscreen();
					effect = branch(() => {
						try {
							fn([...deriveds, ...signals], offscreen.target);
						} catch (error) {
							invoke_error_boundary(error, parent);
						}
					}, EFFECT_OFFSCREEN);
					commit_offscreen = offscreen.commit;
				}

				return;
			}

			if (effect !== null) {
				(batches ??= new Set()).add(batch);
				batch.unskip_effect(effect);
				batch.oncommit(commit, self);
				batch.ondiscard(discard);
			} else {
				effect = branch(() => {
					try {
						fn([...deriveds, ...signals]);
					} catch (error) {
						invoke_error_boundary(error, parent);
					}
				});
			}
		}, EFFECT_TRANSPARENT | EFFECT_PRESERVED);

		if (pending.length > 0 && (block_effect.f & INERT) !== 0) {
			for (const blocker of pending) {
				blocker.run.revalidate_adopters(block_effect);
			}
		}
	}
}

/**
 * @param {Blocker[]} blockers
 * @param {(values: Value[]) => any} fn
 */
export function run_after_blockers(blockers, fn) {
	flatten(blockers, [], [], fn);
}

/**
 * Captures the current effect context so that we can restore it after
 * some asynchronous work has happened (so that e.g. `await a + b`
 * causes `b` to be registered as a dependency).
 * @param {boolean} [hydrate_data] Only resume data hydration for script and template expressions, not e.g. `{#await}` branches.
 */
export function capture(hydrate_data = false) {
	var previous_effect = /** @type {Effect} */ (active_effect);
	var previous_reaction = active_reaction;
	var previous_component_context = component_context;
	var previous_batch = /** @type {Batch} */ (current_batch);
	var previous_renderer = custom_renderers_flag ? current_renderer : null;

	if (DEV) {
		var previous_dev_stack = dev_stack;
	}

	/**
	 * @param {Batch | null} [batch] the batch to continue in, if not the one that was active before
	 */
	return function restore(batch = previous_batch) {
		set_active_effect(previous_effect);
		set_active_reaction(previous_reaction);
		set_component_context(previous_component_context);
		set_hydrating_data(hydrate_data);

		if (custom_renderers_flag) {
			set_renderer(previous_renderer);
		}

		if (batch !== null && (previous_effect.f & DESTROYED) === 0) {
			// A batch that was merged into another one continues as that one.
			// TODO we only need the check here because `{#await ...}` blocks
			// are anomalous. Once we retire them we can get rid of it
			merge_target(batch).activate();
		}

		if (DEV) {
			set_reactivity_loss_tracker(null);
			set_dev_stack(previous_dev_stack);
		}
	};
}

/** `true` between a `save` thunk restoring a context and the end of that synchronous segment */
var restored = false;

/**
 * Wraps an `await` expression in such a way that the effect context that was
 * active before the expression evaluated can be reapplied afterwards —
 * `await a + b` becomes `(await $.save(a))() + b`
 * @template T
 * @param {T | Promise<T>} value
 * @returns {Promise<() => T>}
 */
export async function save(value) {
	var restore = capture(hydrating || hydrating_data);
	// `await` reads a thenable's `then` synchronously, which can read state (a
	// SvelteKit remote query does), so read it while the context is still active
	var promise = Promise.resolve(value);
	// the context restored by an earlier `save` in this expression must not
	// outlive the synchronous segment that is about to end at this `await`
	unsave();

	try {
		var resolved = await promise;
	} catch (error) {
		// Restore context in the caller's continuation, before its catch/finally runs.
		return () => {
			restore();
			restored = true;
			throw error;
		};
	}

	return () => {
		restore();
		restored = true;
		return resolved;
	};
}

/** Capture context for the implicit awaits in a `for await` loop. */
export function save_context() {
	var restore = capture();

	return () => {
		// Getting the iterator can throw synchronously, before we suspend.
		if (active_effect === null) {
			restore();
			restored = true;
		}
	};
}

/**
 * Unset the context if a `save` thunk restored it in the current synchronous segment,
 * so that a foreign microtask can never run inside a restored reaction context.
 * Called at every suspension point, and at the end of async expression bodies —
 * `async () => (await $.save(a))().b` becomes `async () => { try { return (await $.save(a))().b; } finally { $.unsave(); } }`
 */
export function unsave() {
	if (restored) unset_context();
}

/**
 * Reset `current_async_effect` after the `promise` resolves, so
 * that we can emit `await_reactivity_loss` warnings
 * @template T
 * @param {Promise<T>} promise
 * @returns {Promise<() => T>}
 */
export async function track_reactivity_loss(promise) {
	var previous_reactivity_loss_tracker = reactivity_loss_tracker;
	// Ensure that unrelated reads after an async operation is kicked off don't cause false positives
	queueMicrotask(() => {
		if (reactivity_loss_tracker === previous_reactivity_loss_tracker) {
			set_reactivity_loss_tracker(null);
		}
	});

	var value = await promise;

	return () => {
		set_reactivity_loss_tracker(previous_reactivity_loss_tracker);
		// While this can result in false negatives it also guards against the more important
		// false positives that would occur if this is the last in a chain of async operations,
		// and the reactivity_loss_tracker would then stay around until the next async operation happens.
		queueMicrotask(() => {
			if (reactivity_loss_tracker === previous_reactivity_loss_tracker) {
				set_reactivity_loss_tracker(null);
			}
		});

		return value;
	};
}

/**
 * Used in `for await` loops in DEV, so
 * that we can emit `await_reactivity_loss` warnings
 * after each `async_iterator` result resolves and
 * after the `async_iterator` return resolves (if it runs)
 * @template T
 * @template TReturn
 * @param {Iterable<T> | AsyncIterable<T>} iterable
 * @returns {AsyncGenerator<T, TReturn | undefined>}
 */
export async function* for_await_track_reactivity_loss(iterable) {
	// This is based on the algorithms described in ECMA-262:
	// ForIn/OfBodyEvaluation
	// https://tc39.es/ecma262/multipage/ecmascript-language-statements-and-declarations.html#sec-runtime-semantics-forin-div-ofbodyevaluation-lhs-stmt-iterator-lhskind-labelset
	// AsyncIteratorClose
	// https://tc39.es/ecma262/multipage/abstract-operations.html#sec-asynciteratorclose

	/** @type {AsyncIterator<T, TReturn>} */
	// @ts-ignore
	const iterator = iterable[Symbol.asyncIterator]?.() ?? iterable[Symbol.iterator]?.();

	if (iterator === undefined) {
		throw new TypeError('value is not async iterable');
	}

	// eslint-disable-next-line no-useless-assignment
	let invoke_return = true;

	try {
		while (true) {
			const { done, value } = (await track_reactivity_loss(iterator.next()))();
			if (done) {
				invoke_return = false;
				break;
			}
			var prev = reactivity_loss_tracker;
			try {
				yield value;
			} catch (e) {
				set_reactivity_loss_tracker(prev);
				// If the yield throws, we need to call `return` but not return its value, instead rethrow
				if (iterator.return !== undefined) {
					(await track_reactivity_loss(iterator.return()))();
				}
				throw e;
			}
			set_reactivity_loss_tracker(prev);
		}
	} catch (error) {
		invoke_return = false;
		throw error;
	} finally {
		// If the iterator had an abrupt completion (break) and `return` is defined on the iterator, call it and return the value
		if (invoke_return && iterator.return !== undefined) {
			// eslint-disable-next-line no-unsafe-finally
			return /** @type {TReturn} */ ((await track_reactivity_loss(iterator.return()))().value);
		}
	}
}

export function unset_context(deactivate_batch = true) {
	restored = false;
	set_hydrating_data(false);
	set_active_effect(null);
	set_active_reaction(null);
	set_component_context(null);
	if (custom_renderers_flag) {
		set_renderer(null);
	}
	if (deactivate_batch) current_batch?.deactivate();

	if (DEV) {
		set_reactivity_loss_tracker(null);
		set_dev_stack(null);
	}
}

/**
 * The script's state while a `run` step executes.
 * Async expressions set `batch` when they deliver their first value. `continued` holds callbacks
 * to run after the script resumes, and `signals` lists the expressions in creation order.
 * @type {Runner | null}
 */
export let current_runner = null;

class Runner {
	/** @type {ReturnType<typeof capture>} */
	#restore;

	/**
	 * Other batches that share this run
	 * @type {Set<Batch>}
	 */
	#adopters = new Set();

	/** @type {Batch} */
	#batch;

	/** @type {Array<() => void>} */
	continued = [];

	/**
	 * Async deriveds created during this run
	 * @type {Source[]}
	 */
	signals = [];

	/** Whether the full initialization promise chain is still pending. */
	running = true;

	constructor() {
		// TODO this should be unnecessary! these should just be class initializers. but
		// something somewhere (vitest?) must be doing some transpilation that breaks classes
		this.#batch = /** @type {Batch} */ (current_batch);
		this.#restore = capture(hydrating || hydrating_data);
	}

	/** The batch to continue in, even if the original fork was discarded. */
	get_batch() {
		if (!merge_target(this.#batch).linked) {
			for (const b of this.#adopters) {
				var target = merge_target(b);
				if (target.linked) this.#batch = target;
			}
		}

		return this.#batch;
	}

	restore() {
		this.#restore(this.get_batch());
	}

	/**
	 *
	 * @param {Array<() => void | Promise<void>>} thunks
	 */
	run(thunks) {
		var active = /** @type {Effect} */ (active_effect);

		var promise = Promise.resolve(this.#invoke(thunks[0]));
		var blockers = [new Blocker(this, promise)];

		for (const fn of thunks.slice(1)) {
			promise = promise.then(() => {
				if ((active.f & DESTROYED) !== 0) {
					throw STALE_REACTION;
				}

				try {
					this.restore();
					return this.#invoke(fn);
				} finally {
					// We gotta unset context directly in case the function returns a promise, in which case
					// unset_context in .finally() would be too late
					unset_context();
					// Release buffered results now that the script has used the previous step's first values.
					this.#continue();
				}
			});

			blockers.push(new Blocker(this, promise));
		}

		promise = promise
			.catch((error) => {
				if ((active.f & DESTROYED) === 0) {
					this.restore();

					try {
						invoke_error_boundary(error, active);
					} finally {
						unset_context();
					}
				}
			})
			// The last step has no following step to release its buffered results.
			.finally(() => this.#continue());

		async_effect(() => {
			// Inside an effect so later adopting branches can rerun this
			if (!this.running) return;
			var self = /** @type {Effect} */ (active_effect);
			var batch = merge_target(/** @type {Batch} */ (current_batch));
			if (this.#adopters.has(batch)) return;
			this.#adopters.add(batch);
			var decrement_pending = increment_pending();
			batch.oncommit(() => {
				if (this.running) self.dv = null;
			});

			promise.finally(() => {
				this.running = false;

				// An adopting batch must also run effects created after it adopted the script's branch.
				var target = merge_target(batch);

				if (target.linked && (active.f & DESTROYED) === 0) {
					target.revalidate_branch(active);
				}

				decrement_pending();
			});
		});

		return blockers;
	}

	/**
	 * Schedule `effect` in any linked adopting batch that doesn't skip it (for effects
	 * created after `promise.finally` already revalidated the runner's branch).
	 * @param {Effect} effect
	 */
	revalidate_adopters(effect) {
		for (const b of this.#adopters) {
			var target = merge_target(b);
			if (target.linked && !target.is_skipped(effect)) {
				target.schedule(effect, DIRTY);
			}
		}
	}

	/**
	 * Switch away from the previous batch (which is now obsolete)
	 * to another one
	 * @param {Batch} batch
	 */
	switch(batch) {
		this.#batch = batch;
	}

	#continue() {
		for (const fn of this.continued.splice(0)) fn();
	}

	/**
	 * @param {() => void | Promise<void>} fn
	 */
	#invoke(fn) {
		var previous_runner = current_runner;
		current_runner = this;

		try {
			return fn();
		} finally {
			current_runner = previous_runner;
		}
	}
}

export class Blocker {
	settled = false;
	failed = false;

	/**
	 * @param {Runner} run
	 * @param {Promise<any>} promise
	 */
	constructor(run, promise) {
		this.run = run;
		this.promise = promise
			.catch(() => {
				this.failed = true;
			})
			.finally(() => {
				this.settled = true;
				unset_context();
			});
	}
}

/**
 * @param {Array<() => void | Promise<void>>} thunks
 */
export function run(thunks) {
	return new Runner().run(thunks);
}

/**
 * @param {Blocker[]} blockers
 */
export function wait(blockers) {
	return Promise.all(blockers.map((b) => b.promise));
}

/**
 * Adds pending work to the current batch, and updates `$effect.pending()` on the active boundary.
 * If the batch is merged into another one before the work is done, it's that batch's from then on (see `Batch#merge`)
 * @returns {() => void}
 */
export function increment_pending() {
	var effect = /** @type {Effect} */ (active_effect);
	var boundary = effect.b; // undefined if called outside the render tree, e.g. a standalone $effect.root
	var batch = merge_target(/** @type {Batch} */ (current_batch));

	batch.increment(effect);
	boundary?.update_effect_pending(1);

	return () => {
		// Update the pending source before the batch can flush and commit the resolved content.
		boundary?.update_effect_pending(-1);
		merge_target(batch).decrement(effect);
	};
}

/**
 * The batch that `batch` was merged into, if any (transitively), else `batch` itself
 * @param {Batch} batch
 */
export function merge_target(batch) {
	while (batch.merged !== null) batch = batch.merged;
	return batch;
}
