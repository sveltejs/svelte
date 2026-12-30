/** @import { Effect, Source, TemplateNode, } from '#client' */
import {
	BOUNDARY_EFFECT,
	DERIVED,
	DESTROYED,
	DESTROYING,
	DIRTY,
	EFFECT_PRESERVED,
	EFFECT_TRANSPARENT
} from '#client/constants';
import {
	HYDRATION_ERROR,
	HYDRATION_START_ELSE,
	HYDRATION_START_FAILED
} from '../../../../constants.js';
import { component_context, set_component_context } from '../../context.js';
import { invoke_error_boundary } from '../../error-handling.js';
import {
	block,
	branch,
	destroy_effect,
	move_effect,
	pause_effect
} from '../../reactivity/effects.js';
import {
	active_effect,
	active_reaction,
	get,
	set_active_effect,
	set_active_reaction,
	untrack
} from '../../runtime.js';
import {
	hydrate_next,
	hydrate_node,
	hydrating,
	next,
	read_hydration_instruction,
	skip_nodes,
	set_hydrate_node,
	set_hydrating
} from '../hydration.js';
import { queue_micro_task } from '../task.js';
import * as e from '../../errors.js';
import * as w from '../../warnings.js';
import { DEV } from 'esm-env';
import {
	Batch,
	batch_values,
	current_batch,
	in_real_world,
	pending_boundaries
} from '../../reactivity/batch.js';
import { internal_set, source } from '../../reactivity/sources.js';
import { tag } from '../../dev/tracing.js';
import { createSubscriber } from '../../../../reactivity/create-subscriber.js';
import { create_anchor, create_fragment, append_child, insert_before } from '../operations.js';
import { set_signal_status } from '../../reactivity/status.js';
import { push_renderer, pop_renderer } from '../../custom-renderer/state.js';
import { async_mode_flag, custom_renderers_flag } from '../../../flags/index.js';

/**
 * @typedef {{
 * 	 onerror?: ((error: unknown, reset: () => void) => void) | null;
 *   failed?: ((anchor: Node, error: () => unknown, reset: () => () => void) => void) | null;
 *   pending?: ((anchor: Node) => void) | null;
 * }} BoundaryProps
 */

var flags = EFFECT_TRANSPARENT | EFFECT_PRESERVED;

/**
 * Whether a `<svelte:boundary>` was ever created (i.e. `boundary` was called). Until then every boundary is a
 * root boundary created by `mount`/`hydrate` (which construct `Boundary` directly), which has neither `failed` nor
 * `onerror`, so `Boundary#error` always rethrows and the error handling of `<svelte:boundary>` can be skipped.
 * Since this is only assigned in `boundary`, bundlers treat it as `false` when that isn't bundled, and remove
 * the error handling it guards from apps without `<svelte:boundary>`. It must be the first operand of those
 * guards so that they can be folded away
 */
let boundaries_used = false;

/**
 * @param {TemplateNode} node
 * @param {BoundaryProps} props
 * @param {((anchor: Node) => void)} children
 * @param {((error: unknown) => unknown) | undefined} [transform_error]
 * @returns {void}
 */
export function boundary(node, props, children, transform_error) {
	boundaries_used = true;
	new Boundary(node, props, children, transform_error);
}

export class Boundary {
	/** @type {Boundary | null} */
	parent;

	is_pending = false;

	/**
	 * API-level transformError transform function. Transforms errors before they reach the `failed` snippet.
	 * Inherited from parent boundary, or defaults to identity.
	 * @type {(error: unknown) => unknown}
	 */
	transform_error;

	/** @type {TemplateNode} */
	#anchor;

	/** @type {TemplateNode | null} */
	#hydrate_open = hydrating ? hydrate_node : null;

	/** @type {BoundaryProps} */
	#props;

	/** @type {((anchor: Node) => void)} */
	#children;

	/** @type {Effect} */
	#effect;

	/** @type {Effect | null} */
	#main_effect = null;

	/** @type {Effect | null} */
	#pending_effect = null;

	/** @type {Effect | null} */
	#failed_effect = null;

	#has_retried = false;

	/** @type {DocumentFragment | null} */
	#offscreen_fragment = null;

	/**
	 * The number of pending async deriveds/expressions. Public so that `pending()` can
	 * create the `effect_pending` source with the current count
	 */
	local_pending_count = 0;
	#pending_count_update_queued = false;

	/**
	 * User effects created inside this boundary. They will run when the boundary is revealed
	 * @type {Effect[]}
	 */
	#effects = [];

	/**
	 * A source containing the number of pending async deriveds/expressions.
	 * Only created if `$effect.pending()` is used inside the boundary,
	 * otherwise updating the source results in needless `Batch.ensure()`
	 * calls followed by no-op flushes. Created and cleared by `pending()` (outside the class, so
	 * that `createSubscriber` is tree-shaken when `$effect.pending()` is unused)
	 * @type {Source<number> | null}
	 */
	effect_pending = null;

	/**
	 * Subscribes the current reaction to `effect_pending`. Created by `pending()` on first use
	 * @type {(() => void) | null}
	 */
	effect_pending_subscriber = null;

	/**
	 * @param {TemplateNode} node
	 * @param {BoundaryProps} props
	 * @param {((anchor: Node) => void)} children
	 * @param {((error: unknown) => unknown) | undefined} [transform_error]
	 */
	constructor(node, props, children, transform_error) {
		this.#anchor = node;
		this.#props = props;

		this.#children = (anchor) => {
			var effect = /** @type {Effect} */ (active_effect);

			effect.b = this;
			effect.f |= BOUNDARY_EFFECT;

			children(anchor);
		};

		this.parent = /** @type {Effect} */ (active_effect).b;

		// Inherit transform_error from parent boundary, or use the provided one, or default to identity
		this.transform_error = transform_error ?? this.parent?.transform_error ?? ((e) => e);

		this.#effect = block(() => {
			if (hydrating) {
				const comment_data = read_hydration_instruction(
					/** @type {TemplateNode} */ (this.#hydrate_open)
				);
				hydrate_next();

				const server_rendered_pending = async_mode_flag && comment_data === HYDRATION_START_ELSE;
				const server_rendered_failed = comment_data.startsWith(HYDRATION_START_FAILED);

				if (server_rendered_failed) {
					// Server rendered the failed snippet - hydrate it.
					// The serialized error is embedded in the comment: <!--[?<json>-->
					const serialized_error = JSON.parse(comment_data.slice(HYDRATION_START_FAILED.length));
					this.#hydrate_failed_content(serialized_error);
				} else if (server_rendered_pending) {
					this.#hydrate_pending_content();
				} else {
					this.#hydrate_resolved_content();
				}
			} else {
				this.#render();
			}

			// avoid reading the value of `pending` so that state in the expression isn't treated as a dependency
			if (async_mode_flag && 'pending' in props) {
				return () => {
					pending_boundaries.delete(this);
				};
			}
		}, flags);

		if (hydrating) {
			this.#anchor = hydrate_node;
		}
	}

	#hydrate_resolved_content() {
		var was_hydrating = hydrating;

		try {
			this.#main_effect = branch(() => this.#children(this.#anchor));
		} catch (error) {
			// a block with a hydration mismatch may have turned hydration off before throwing
			if (was_hydrating) set_hydrating(true);
			this.error(error);
		}
	}

	/**
	 * @param {unknown} error The deserialized error from the server's hydration comment
	 */
	#hydrate_failed_content(error) {
		const failed = untrack(() => this.#props.failed);
		const { reset, invoke_onerror } = this.#create_reset(error);

		// `onerror` may mutate state, which is disallowed while hydrating
		queue_micro_task(invoke_onerror);

		if (!failed) return;

		this.#failed_effect = branch(() => {
			failed(
				this.#anchor,
				() => error,
				() => reset
			);
		});
	}

	/**
	 * Creates the `reset` function for a failed boundary, along with a function
	 * that invokes `onerror` with it (if provided)
	 * @param {unknown} error
	 * @returns {{ reset: () => void, invoke_onerror: () => void }}
	 */
	#create_reset(error) {
		var did_reset = false;
		var calling_on_error = false;

		const reset = () => {
			if (this.#is_destroyed()) return;

			if (did_reset) {
				w.svelte_boundary_reset_noop();
				return;
			}

			did_reset = true;
			this.#has_retried = false;

			if (calling_on_error) {
				e.svelte_boundary_reset_onerror();
			}

			if (this.#failed_effect !== null) {
				pause_effect(this.#failed_effect, () => {
					this.#failed_effect = null;
				});
			}

			this.#run(() => {
				this.#render();
			});
		};

		const invoke_onerror = () => {
			if (this.#is_destroyed()) return;

			try {
				calling_on_error = true;
				this.#props.onerror?.(error, reset);
				calling_on_error = false;
			} catch (err) {
				invoke_error_boundary(err, this.#effect && this.#effect.parent);
			}
		};

		return { reset, invoke_onerror };
	}

	#is_destroyed() {
		return (this.#effect.f & (DESTROYED | DESTROYING)) !== 0;
	}

	#hydrate_pending_content() {
		const pending = untrack(() => this.#props.pending);
		if (!async_mode_flag || !pending) return;

		this.is_pending = true;
		this.#pending_effect = branch(() => pending(this.#anchor));

		queue_micro_task(() => {
			if (this.#is_destroyed()) return;

			var previous_renderer = custom_renderers_flag ? push_renderer(this.#effect.r) : null;
			var fragment = (this.#offscreen_fragment = create_fragment());
			var anchor = create_anchor();

			append_child(fragment, anchor);

			try {
				this.#main_effect = this.#run(() => branch(() => this.#children(anchor)));

				var batch = Batch.ensure(); // See explanation in `#render`

				if (!async_mode_flag || this.is_ready(batch)) {
					this.reveal();
				} else {
					pending_boundaries.add(this);
				}
			} catch (error) {
				try {
					this.error(error);
				} catch (error) {
					invoke_error_boundary(error, this.#effect.parent);
				}
			} finally {
				if (custom_renderers_flag) pop_renderer(previous_renderer);
			}
		});
	}

	/**
	 * We use `Batch.ensure()` rather than `current_batch` as the default because a Cartesian demon
	 * might have called `flushSync()` while we created `#main_effect`, in which case
	 * `current_batch` will either be `null` or (if an `$effect` was scheduled)
	 * the next batch, in which the boundary will be revealed.
	 * @param {Batch} [batch]
	 */
	#render(batch = Batch.ensure()) {
		try {
			this.local_pending_count = 0;

			this.#main_effect = branch(() => {
				this.#children(this.#anchor);
			});

			// avoid tracking `pending`, otherwise the children are appended whenever state in `pending` changes
			const pending = async_mode_flag ? untrack(() => this.#props.pending) : undefined;

			if (pending && !this.is_ready(batch)) {
				this.is_pending = true;
				var fragment = (this.#offscreen_fragment = create_fragment());
				move_effect(this.#main_effect, fragment);

				this.#pending_effect = branch(() => pending(this.#anchor));
				pending_boundaries.add(this);
			}
		} catch (error) {
			this.error(error);
		}
	}

	/**
	 * Defer an effect inside a pending boundary until the boundary resolves
	 * @param {Effect} effect
	 */
	defer_effect(effect) {
		this.#effects.push(effect);
	}

	/**
	 * @template T
	 * @param {() => T} fn
	 * @param {boolean} [with_view]
	 */
	#run(fn, with_view = true) {
		var previous_effect = active_effect;
		var previous_reaction = active_reaction;
		var previous_ctx = component_context;

		set_active_effect(this.#effect);
		set_active_reaction(this.#effect);
		set_component_context(this.#effect.ctx);

		var previous_renderer = custom_renderers_flag ? push_renderer(this.#effect.r) : null;

		try {
			// This can run outside traversal. Initialize async effects in the batch's view,
			// rather than recording a global run that its first traversal may supersede.
			return with_view ? Batch.ensure().with_view(fn) : fn();
		} finally {
			set_active_effect(previous_effect);
			set_active_reaction(previous_reaction);
			set_component_context(previous_ctx);
			if (custom_renderers_flag) pop_renderer(previous_renderer);
		}
	}

	/**
	 * @param {Batch} batch
	 */
	is_ready(batch) {
		return batch.is_boundary_ready(/** @type {Effect} */ (this.#main_effect));
	}

	reveal() {
		this.is_pending = false;
		this.#has_retried = false;
		if (async_mode_flag) pending_boundaries.delete(this);

		if (this.#pending_effect) {
			pause_effect(this.#pending_effect, () => {
				this.#pending_effect = null;
			});
		}

		if (this.#offscreen_fragment) {
			var previous_renderer = custom_renderers_flag ? push_renderer(this.#effect.r) : null;

			try {
				insert_before(this.#anchor, this.#offscreen_fragment);
				this.#offscreen_fragment = null;
			} finally {
				if (custom_renderers_flag) pop_renderer(previous_renderer);
			}
		}
	}

	/**
	 * @param {Effect[]} queue
	 */
	queue_effects(queue) {
		for (const effect of this.#effects) {
			set_signal_status(effect, DIRTY);
			queue.push(effect);
		}

		this.#effects.length = 0;
	}

	/**
	 * Update the source that powers `$effect.pending()` inside this boundary.
	 * Do not call from inside the class
	 * @param {1 | -1} d
	 */
	update_effect_pending(d) {
		if (!async_mode_flag) return;

		this.local_pending_count += d;

		if (!this.effect_pending || this.#pending_count_update_queued) return;
		this.#pending_count_update_queued = true;

		queue_micro_task(() => {
			this.#pending_count_update_queued = false;
			if (this.effect_pending) {
				internal_set(this.effect_pending, this.local_pending_count);
			}
		});
	}

	/** @param {unknown} error */
	error(error) {
		if (error === HYDRATION_ERROR) {
			throw error;
		}

		// If we have nothing to capture the error, or if we hit an error while
		// rendering the fallback, re-throw for another boundary to handle.
		// (Without `boundaries_used`, this is a root boundary, which has neither — see its docs)
		// Error handlers must not be tracked. Otherwise, its children may render in addition to
		// the failed snippet when the handler expression reevaluates
		if (!boundaries_used || !untrack(() => this.#props.onerror || this.#props.failed)) {
			throw error;
		}

		if (async_mode_flag && current_batch?.is_fork) {
			if (this.#main_effect) current_batch.skip_effect(this.#main_effect);
			if (this.#pending_effect) current_batch.skip_effect(this.#pending_effect);
			if (this.#failed_effect) current_batch.skip_effect(this.#failed_effect);

			current_batch.oncommit(() => {
				if (!this.#is_destroyed()) this.#handle_error(error);
			});
		} else if (
			async_mode_flag &&
			!this.#has_retried &&
			current_batch !== null &&
			current_batch.linked &&
			has_view_overrides()
		) {
			// The error occurred in a batch view that undoes writes of other batches, rather
			// than in the real world (like an earlier pending batch's value that is only
			// temporarily hidden from this view). Don't tear down the boundary and latch
			// into `failed` for an error that may not exist in the real world: once this
			// batch commits, retry its content in the real world, which then handles any
			// error that still occurs normally.
			const batch = current_batch;
			const main_effect = this.#main_effect;

			if (this.#main_effect) batch.skip_effect(this.#main_effect);
			if (this.#pending_effect) batch.skip_effect(this.#pending_effect);
			if (this.#failed_effect) batch.skip_effect(this.#failed_effect);

			batch.oncommit(() => {
				queue_micro_task(() => {
					if (this.#is_destroyed() || this.#main_effect !== main_effect) return;

					const retry_batch = Batch.ensure();
					retry_batch.is_real_world = true;

					// Re-arm once the retried content has settled cleanly, so that a later
					// independent error in a batch view can recover too. Until then (and on
					// failure, when `#clear_effects` resets `#main_effect`) the guard stays in
					// place so a rejecting retry doesn't loop back into recovery.
					retry_batch.oncommit(() => {
						if (!this.#is_destroyed() && !this.is_pending && this.#main_effect !== null) {
							this.#has_retried = false;
						}
					});

					retry_batch.with_view(() => {
						in_real_world(() => {
							this.#has_retried = true;
							this.#clear_effects();

							this.#run(() => {
								this.#render(retry_batch);
							}, false);
						});
					});

					retry_batch.flush();
				});
			});
		} else {
			this.#handle_error(error);
		}
	}

	#clear_effects() {
		if (async_mode_flag && this.is_pending) {
			this.is_pending = false;
			pending_boundaries.delete(this);
		}

		if (this.#main_effect) {
			destroy_effect(this.#main_effect);
			this.#main_effect = null;
		}

		if (this.#pending_effect) {
			destroy_effect(this.#pending_effect);
			this.#pending_effect = null;
		}

		if (this.#failed_effect) {
			destroy_effect(this.#failed_effect);
			this.#failed_effect = null;
		}
	}

	/**
	 * @param {unknown} error
	 */
	#handle_error(error) {
		// Only reachable from `error()` after the check above, so unreachable without `boundaries_used`.
		// This guard exists so that bundlers can drop the body (rollup can't remove unused class members)
		if (!boundaries_used) return;

		this.#clear_effects();

		if (hydrating) {
			set_hydrate_node(/** @type {TemplateNode} */ (this.#hydrate_open));
			next();
			set_hydrate_node(skip_nodes());
		}

		const failed = untrack(() => this.#props.failed);

		/** @param {unknown} transformed_error */
		const handle_error_result = (transformed_error) => {
			if (this.#is_destroyed()) return;

			const { reset, invoke_onerror } = this.#create_reset(transformed_error);

			invoke_onerror();

			if (failed && !this.#is_destroyed()) {
				this.#failed_effect = this.#run(() => {
					try {
						return branch(() => {
							// errors in `failed` snippets cause the boundary to error again
							// TODO Svelte 6: revisit this decision, most likely better to go to parent boundary instead
							var effect = /** @type {Effect} */ (active_effect);

							effect.b = this;
							effect.f |= BOUNDARY_EFFECT;

							failed(
								this.#anchor,
								() => transformed_error,
								() => reset
							);
						});
					} catch (error) {
						invoke_error_boundary(error, /** @type {Effect} */ (this.#effect.parent));
						return null;
					}
				});
			}
		};

		queue_micro_task(() => {
			if (this.#is_destroyed()) return;

			// Run the error through the API-level transformError transform (e.g. SvelteKit's handleError)
			/** @type {unknown} */
			var result;
			try {
				result = this.transform_error(error);
			} catch (e) {
				invoke_error_boundary(e, this.#effect && this.#effect.parent);
				return;
			}

			if (
				result !== null &&
				typeof result === 'object' &&
				typeof (/** @type {any} */ (result).then) === 'function'
			) {
				// transformError returned a Promise — wait for it
				/** @type {any} */ (result).then(
					handle_error_result,
					/** @param {unknown} e */
					(e) => invoke_error_boundary(e, this.#effect && this.#effect.parent)
				);
			} else {
				// Synchronous result — handle immediately
				handle_error_result(result);
			}
		});
	}
}

function has_view_overrides() {
	if (batch_values === null) return false;

	for (const [source, entry] of batch_values) {
		if ((source.f & DERIVED) === 0 && entry.wv !== source.wv) return true;
	}

	return false;
}

export function pending() {
	if (active_effect === null) {
		e.effect_pending_outside_reaction();
	}

	// `const` so that the `null` check below narrows `boundary` inside the closures too
	const boundary = active_effect.b;

	if (boundary === null) {
		return 0; // TODO eventually we will need this to be global
	}

	// The subscriber is created here rather than in the `Boundary` class (rollup can't tree-shake
	// class members), so that `createSubscriber` is only bundled if `$effect.pending()` is used
	boundary.effect_pending_subscriber ??= createSubscriber(() => {
		boundary.effect_pending = source(boundary.local_pending_count);

		if (DEV) {
			tag(boundary.effect_pending, '$effect.pending()');
		}

		return () => {
			boundary.effect_pending = null;
		};
	});

	boundary.effect_pending_subscriber();
	return get(/** @type {Source<number>} */ (boundary.effect_pending));
}
