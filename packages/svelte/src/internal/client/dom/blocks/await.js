/** @import { Effect, Source, TemplateNode } from '#client' */
import { is_promise } from '../../../shared/utils.js';
import { block } from '../../reactivity/effects.js';
import { internal_set, mutable_source, source } from '../../reactivity/sources.js';
import {
	hydrate_next,
	hydrating,
	skip_nodes,
	set_hydrate_node,
	set_hydrating
} from '../hydration.js';
import { queue_micro_task } from '../task.js';
import { get_node_value, should_defer_append } from '../operations.js';
import { HYDRATION_START_ELSE, UNINITIALIZED } from '../../../../constants.js';
import { ASYNC, DESTROYED, EFFECT_PRESERVED } from '#client/constants';
import { is_runes } from '../../context.js';
import { Batch, current_batch, flushSync, is_flushing_sync } from '../../reactivity/batch.js';
import { BranchManager } from './branches.js';
import { capture, merge_target, unset_context } from '../../reactivity/async.js';
import { DEV } from 'esm-env';
import { active_effect } from '../../runtime.js';
import { invoke_error_boundary } from '../../error-handling.js';
import { async_mode_flag } from '../../../flags/index.js';

const PENDING = 0;
const THEN = 1;
const CATCH = 2;

/** @typedef {typeof PENDING | typeof THEN | typeof CATCH} AwaitState */

/**
 * @template V
 * @param {TemplateNode} node
 * @param {(() => any)} get_input
 * @param {null | ((anchor: Node) => void)} pending_fn
 * @param {null | ((anchor: Node, value: Source<V>) => void)} then_fn
 * @param {null | ((anchor: Node, error: unknown) => void)} catch_fn
 * @returns {void}
 */
export function await_block(node, get_input, pending_fn, then_fn, catch_fn) {
	if (hydrating) {
		hydrate_next();
	}

	var runes = is_runes();

	var v = /** @type {V} */ (UNINITIALIZED);
	var value = runes ? source(v) : mutable_source(v, false, false);
	var error = runes ? source(v) : mutable_source(v, false, false);

	// like the result of an async expression, the states of a run belong to the batch
	// that holds them: another batch's commit doesn't overwrite them (see `BatchValue#async`)
	value.f |= ASYNC;
	error.f |= ASYNC;

	if (DEV) {
		value.label = '{#await ...} value';
		error.label = '{#await ...} error';
	}

	var branches = new BranchManager(node);

	/** The latest run of the block in the real world */
	var current = {};

	/**
	 * The latest run of the block in each fork that ran it. Once the fork is committed, that's a run of the real
	 * world (and so are its later runs), until a later run in the real world supersedes it (`null`)
	 * @type {Map<Batch, {} | null>}
	 */
	var forks = new Map();

	/** @param {Batch} batch */
	var commit = (batch) => {
		var run = forks.get(batch);
		if (run) current = run;
		forks.delete(batch);
	};

	/** @param {Batch} batch */
	var discard = (batch) => {
		forks.delete(batch);
	};

	/**
	 * @param {{}} run
	 * @param {Batch} batch
	 */
	var is_latest = (run, batch) => {
		if (!async_mode_flag) return run === current;

		if (forks.has(batch)) return forks.get(batch) === run;
		if (run !== current) return false;

		// a fork that was committed since supersedes it
		for (const [b, r] of forks) {
			if (!b.is_fork && r !== null) return false;
		}

		return true;
	};

	/**
	 * The batch that the states of a run in `batch` go into, if they aren't their own batch: the fork, so that they
	 * don't show before it's committed — and once it is, the batch it became, so that they land along with the rest
	 * of its changes while those are pending (its later runs, too: they replace the states it holds)
	 * @param {Batch} batch
	 */
	var owner = (batch) => {
		if (!async_mode_flag) return null;

		var target = merge_target(batch);
		return forks.has(batch) && target.linked ? target : null;
	};

	/**
	 * Pending batches that select whatever state the latest run with a promise is in, because the state of
	 * such a run replaced the branch they selected (if any): committing them must not bring back an older one
	 * @type {Set<Batch>}
	 */
	var followers = new Set();

	/** @param {AwaitState} state */
	var follow = (state) => {
		for (const batch of followers) {
			if (batch.linked) branches.select(batch, state);
			else followers.delete(batch);
		}
	};

	block(() => {
		var effect = /** @type {Effect} */ (active_effect);
		var batch = /** @type {Batch} */ (current_batch);
		var input = get_input();
		var run = {};

		// (not the first run, which creates the block for every batch's view, see `should_defer_append`)
		var fork = async_mode_flag && batch.is_fork && should_defer_append();

		if (async_mode_flag && (fork || forks.has(batch))) {
			forks.set(batch, run);
			batch.oncommit(commit);
			batch.ondiscard(discard);
		}

		if (!fork) {
			if (async_mode_flag) {
				for (const b of forks.keys()) {
					if (!b.is_fork && b !== batch) forks.set(b, null);
				}
			}

			current = run;
		}

		/** Whether or not there was a hydration mismatch. Needs to be a `let` or else it isn't treeshaken out */
		// @ts-ignore coercing `node` to a `Comment` causes TypeScript and Prettier to fight
		let mismatch =
			hydrating && is_promise(input) === (get_node_value(node) === HYDRATION_START_ELSE);

		if (mismatch) {
			// Hydration mismatch: remove everything inside the anchor and start fresh
			set_hydrate_node(skip_nodes());
			set_hydrating(false);
		}

		if (is_promise(input)) {
			var restore = capture();
			var resolved = false;
			var sync = true;

			/**
			 * The latest state of this run that was committed (or taken over by another batch)
			 * @type {AwaitState | null}
			 */
			var latest = null;

			/**
			 * @param {AwaitState} state
			 * @param {null | ((target: TemplateNode) => void)} fn
			 */
			const select = (state, fn) => {
				branches.ensure(state, fn);

				if (sync) {
					// like a synchronous input, a thenable that settles right away selects the branch for the batch itself
					followers.delete(batch);
				} else if (async_mode_flag && current_batch !== merge_target(batch)) {
					// The state shows as soon as its own batch commits (or the one that takes it over, if it's merged),
					// but it also has to last when the batch that this run belongs to commits
					/** @param {Batch | null} target */
					const settle = (target) => {
						latest = state;
						if (!is_latest(run, batch)) return;

						var pending = merge_target(batch);
						if (!pending.committed) followers.add(pending);
						if (target !== null) followers.add(target);
						follow(state);
					};

					var own = /** @type {Batch} */ (current_batch);
					own.oncommit(() => settle(null));
					own.onmerge(settle);
				}
			};

			/**
			 * @param {(set: (source: Source, value: any) => void) => void} fn
			 */
			const resolve = (fn) => {
				if ((effect.f & DESTROYED) !== 0 || !is_latest(run, batch)) return;

				if (sync && hydrating) {
					// Wait until hydration is complete before switching from the server's pending branch.
					queueMicrotask(() => resolve(fn));
					return;
				}

				resolved = true;

				var target = owner(batch);

				// A synchronous thenable settles inside the running block, not in a continuation.
				// Keep its context and batch intact for the rest of the branch being created.
				if (sync) {
					try {
						fn(
							target === null
								? internal_set
								: (source, v) => /** @type {Batch} */ (target).capture(source, v, source.equals(v))
						);
					} catch (error) {
						invoke_error_boundary(error, effect);
					}

					return;
				}

				if (target !== null) {
					var previous = current_batch;
					restore(target);

					try {
						fn((source, v) => /** @type {Batch} */ (target).capture(source, v, source.equals(v)));
					} catch (error) {
						invoke_error_boundary(error, effect);
					} finally {
						unset_context(false);
						target.flush();
						if (previous?.linked) previous.activate();
					}

					return;
				}

				// We don't want to restore the previous batch here; {#await} blocks don't follow the async logic
				// we have elsewhere, instead pending/resolve/fail states are each their own batch so to speak.
				restore(null);
				// ...but it might still be set here. That means a `save(...)` has restored it — but that batch will
				// likely already have been committed by the time it resolves, and this resolve should be processed
				// in a separate batch. We're not using batch.deactivate()/activate() above because get_input()
				// could write to sources, which would then incorrectly create a new batch or could mess with
				// async_derived expecting a current_batch to exist.
				if (current_batch === batch) {
					batch.deactivate();
				}
				// Make sure we have a batch, since the branch manager expects one to exist
				Batch.ensure();

				try {
					fn(internal_set);
				} catch (error) {
					invoke_error_boundary(error, effect);
				} finally {
					unset_context(false);

					// without this, the DOM does not update until two ticks after the promise
					// resolves, which is unexpected behaviour (and somewhat irksome to test)
					if (!is_flushing_sync) flushSync();
				}
			};

			input.then(
				(v) => {
					resolve((set) => {
						set(value, v);
						select(THEN, then_fn && ((target) => then_fn(target, value)));
					});
				},
				(e) => {
					resolve((set) => {
						set(error, e);
						select(CATCH, catch_fn && ((target) => catch_fn(target, error)));

						if (!catch_fn) {
							// Rethrow the error if no catch block exists
							throw e;
						}
					});
				}
			);

			sync = false;

			if (hydrating) {
				branches.ensure(PENDING, pending_fn);
			} else {
				// Wait a microtask before checking if we should show the pending state as
				// the promise might have resolved by then
				queue_micro_task(() => {
					if (!resolved) {
						resolve(() => {
							select(PENDING, pending_fn);
						});
					}
				});

				// Unless it settled synchronously, this run didn't select a branch: its states do so in batches of
				// their own, so it doesn't have to run again if this batch is merged into another one. (Not in a fork,
				// whose states are part of it, see `owner`)
				if (async_mode_flag && !resolved && !forks.has(batch) && should_defer_append()) {
					batch.detach_run(effect, (target) => {
						if (!is_latest(run, batch)) return false;
						if (latest !== null) {
							followers.add(target);
							follow(latest);
						}
						return true;
					});
				}
			}
		} else {
			followers.delete(batch);

			if (owner(batch) === batch) batch.capture(value, input, value.equals(input));
			else internal_set(value, input);

			branches.ensure(THEN, then_fn && ((target) => then_fn(target, value)));
		}

		if (mismatch) {
			// continue in hydration mode
			set_hydrating(true);
		}
	}, EFFECT_PRESERVED); // states are selected asynchronously: keep the effect even without dependencies
}
