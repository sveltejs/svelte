/** @import { ComponentContext, ComponentContextLegacy, Derived, Effect, TemplateNode, TransitionManager } from '#client' */
/** @import { Blocker } from './async.js' */
/** @import { Boundary } from '../dom/blocks/boundary.js' */
import {
	is_dirty,
	active_effect,
	active_reaction,
	update_effect,
	get,
	is_destroying_effect,
	remove_reactions,
	set_active_reaction,
	set_is_destroying_effect,
	teardown_version,
	untrack,
	untracking,
	set_active_effect,
	abort_all
} from '../runtime.js';
import {
	DIRTY,
	BRANCH_EFFECT,
	EFFECT,
	DESTROYED,
	INERT,
	BLOCK_EFFECT,
	ROOT_EFFECT,
	EFFECT_TRANSPARENT,
	EFFECT_OFFSCREEN,
	DERIVED,
	EAGER_EFFECT,
	MAYBE_DIRTY,
	EFFECT_PRESERVED,
	ASYNC,
	CONNECTED,
	MANAGED_EFFECT,
	DESTROYING,
	PAUSED,
	BOUNDARY_EFFECT
} from '#client/constants';
import { invoke_error_boundary } from '../error-handling.js';
import * as e from '../errors.js';
import { DEV } from 'esm-env';
import { define_property } from '../../shared/utils.js';
import { get_next_sibling, remove_node, append_child } from '../dom/operations.js';
import { component_context, dev_current_component_function, dev_stack } from '../context.js';
import {
	Batch,
	collected_effects,
	enqueue_detached_root,
	processing_batch,
	set_teardown_context,
	teardown_context
} from './batch.js';
import { flatten } from './async.js';
import { set_signal_status } from './status.js';
import { push_renderer, current_renderer, pop_renderer } from '../custom-renderer/state.js';
import { async_mode_flag, custom_renderers_flag } from '../../flags/index.js';

/**
 * @param {'$effect' | '$effect.pre' | '$inspect'} rune
 */
export function validate_effect(rune) {
	if (active_effect === null) {
		if (active_reaction === null) {
			e.effect_orphan({ rune });
		}

		e.effect_in_unowned_derived();
	}

	if (is_destroying_effect) {
		e.effect_in_teardown({ rune });
	}
}

/**
 * @param {Effect} effect
 * @param {Effect} parent_effect
 */
function push_effect(effect, parent_effect) {
	var parent_last = parent_effect.last;
	if (parent_last === null) {
		parent_effect.last = parent_effect.first = effect;
	} else {
		parent_last.next = effect;
		effect.prev = parent_last;
		parent_effect.last = effect;
	}
}

/**
 * @param {number} type
 * @param {null | (() => void | (() => void))} fn
 * @returns {Effect}
 */
function create_effect(type, fn) {
	var parent = active_effect;

	if (DEV) {
		// Ensure the parent is never an inspect effect
		while (parent !== null && (parent.f & EAGER_EFFECT) !== 0) {
			parent = parent.parent;
		}
	}

	if (parent !== null && (parent.f & INERT) !== 0) {
		type |= INERT;
	}

	/** @type {Effect} */
	var effect = {
		ctx: component_context,
		deps: null,
		dv: null,
		edges: null,
		nodes: null,
		f: type | DIRTY | CONNECTED,
		first: null,
		fn,
		last: null,
		next: null,
		parent,
		b: parent && parent.b,
		prev: null,
		teardown: null,
		wv: 0,
		ac: null,
		r: current_renderer
	};

	if (DEV) {
		effect.component_function = dev_current_component_function;
	}

	/** @type {Effect | null} */
	var e = effect;

	if ((type & EFFECT) !== 0) {
		if (collected_effects !== null) {
			// created during traversal — collect and run afterwards
			collected_effects.push(effect);
		} else {
			// schedule for later
			Batch.ensure().schedule(effect, DIRTY);
		}
	} else if (fn !== null) {
		try {
			update_effect(effect);
		} catch (e) {
			destroy_effect(effect);
			throw e;
		}

		// if an effect doesn't need to be kept in the tree (because it
		// won't re-run, has no DOM, and has no teardown etc)
		// then we skip it and go to its child (if any)
		if (
			e.edges === null &&
			e.teardown === null &&
			e.nodes === null &&
			e.first === e.last && // either `null`, or a singular child
			(e.f & EFFECT_PRESERVED) === 0
		) {
			e = e.first;
			if ((type & BLOCK_EFFECT) !== 0 && (type & EFFECT_TRANSPARENT) !== 0 && e !== null) {
				e.f |= EFFECT_TRANSPARENT;
			}
		}
	}

	if (e !== null) {
		e.parent = parent;

		if (parent !== null) {
			push_effect(e, parent);
		}

		// if we're in a derived, add the effect there too
		if (
			active_reaction !== null &&
			(active_reaction.f & DERIVED) !== 0 &&
			(type & ROOT_EFFECT) === 0
		) {
			var derived = /** @type {Derived} */ (active_reaction);
			(derived.effects ??= []).push(e);
		}
	}

	return effect;
}

/**
 * Internal representation of `$effect.tracking()`
 * @returns {boolean}
 */
export function effect_tracking() {
	return active_reaction !== null && !untracking;
}

/**
 * @param {() => void} fn
 */
export function teardown(fn) {
	const effect = create_effect(0, null);
	set_signal_status(effect, 0);
	effect.teardown = fn;
	return effect;
}

/**
 * Internal representation of `$effect(...)`
 * @param {() => void | (() => void)} fn
 */
export function user_effect(fn) {
	validate_effect('$effect');

	if (DEV) {
		define_property(fn, 'name', {
			value: '$effect'
		});
	}

	// Non-nested `$effect(...)` in a component should be deferred
	// until the component is mounted
	var flags = /** @type {Effect} */ (active_effect).f;
	var defer =
		!active_reaction &&
		(flags & BRANCH_EFFECT) !== 0 &&
		component_context !== null &&
		!component_context.i;

	if (defer) {
		// Top-level `$effect(...)` in an unmounted component — defer until mount
		var context = /** @type {ComponentContext} */ (component_context);
		(context.e ??= []).push(fn);
	} else {
		// Everything else — create immediately
		return create_user_effect(fn);
	}
}

/**
 * @param {() => void | (() => void)} fn
 */
export function create_user_effect(fn) {
	return create_effect(EFFECT, fn);
}

/**
 * Internal representation of `$effect.pre(...)`
 * @param {() => void | (() => void)} fn
 * @returns {Effect}
 */
export function user_pre_effect(fn) {
	validate_effect('$effect.pre');
	if (DEV) {
		define_property(fn, 'name', {
			value: '$effect.pre'
		});
	}
	return create_effect(0, fn);
}

/**
 * Whether an eager effect (`$inspect`, `$state.eager`) was ever created. Until then no reaction
 * has the `EAGER_EFFECT` flag, so code that handles eager effects can be skipped. Since this is only
 * assigned in `eager_effect`, bundlers treat it as `false` when that isn't bundled, and remove
 * the eager-effect handling it guards from apps that use neither `$state.eager` nor `$inspect`.
 * It must be the first operand of those guards so that they can be folded away
 */
export let eager_effects_used = false;

/** @param {() => void | (() => void)} fn */
export function eager_effect(fn) {
	eager_effects_used = true;
	return create_effect(EAGER_EFFECT, fn);
}

/**
 * Internal representation of `$effect.root(...)`
 * @param {() => void | (() => void)} fn
 * @returns {() => void}
 */
export function effect_root(fn) {
	Batch.ensure();
	const effect = create_effect(ROOT_EFFECT | EFFECT_PRESERVED, fn);

	return () => {
		destroy_effect(effect);
	};
}

/**
 * An effect root whose children can transition out
 * @param {() => void} fn
 * @returns {(options?: { outro?: boolean }) => Promise<void>}
 */
export function component_root(fn) {
	Batch.ensure();
	const effect = create_effect(ROOT_EFFECT | EFFECT_PRESERVED, fn);

	return (options = {}) => {
		return new Promise((fulfil) => {
			if (options.outro) {
				var sync = true;
				var done = false;

				pause_effect(
					effect,
					() => {
						destroy_effect(effect);
						if (sync) done = true;
						else fulfil(undefined);
					},
					true,
					true
				);

				// resolve only once `pause_effect` returns, so that an error from an outro rejects
				sync = false;
				if (done) fulfil(undefined);
			} else {
				destroy_effect(effect);
				fulfil(undefined);
			}
		});
	};
}

/**
 * @param {() => void | (() => void)} fn
 * @returns {Effect}
 */
export function effect(fn) {
	return create_effect(EFFECT, fn);
}

/**
 * Internal representation of `$: ..`
 * @param {() => any} deps
 * @param {() => void | (() => void)} fn
 */
export function legacy_pre_effect(deps, fn) {
	var context = /** @type {ComponentContextLegacy} */ (component_context);

	/** @type {{ effect: null | Effect, ran: boolean, deps: () => any }} */
	var token = { effect: null, ran: false, deps };

	context.l.$.push(token);

	token.effect = render_effect(() => {
		deps();

		// If this legacy pre effect has already run before the end of the reset, then
		// bail out to emulate the same behavior.
		if (token.ran) return;

		token.ran = true;

		var effect = /** @type {Effect} */ (active_effect);

		// here, we lie: by setting `active_effect` to be the parent branch, any writes
		// that happen inside `fn` will _not_ cause an unnecessary reschedule, because
		// the affected effects will be children of `active_effect`. this is safe
		// because these effects are known to run in the correct order
		try {
			set_active_effect(effect.parent);
			untrack(fn);
		} finally {
			set_active_effect(effect);
		}
	});
}

export function legacy_pre_effect_reset() {
	var context = /** @type {ComponentContextLegacy} */ (component_context);

	render_effect(() => {
		// Run dirty `$:` statements
		for (var token of context.l.$) {
			token.deps();

			var effect = token.effect;

			// If the effect is clean, then make it MAYBE_DIRTY. This ensures we traverse through
			// the effects dependencies and correctly ensure each dependency is up-to-date.
			if ((effect.f & (DIRTY | MAYBE_DIRTY)) === 0 && effect.edges !== null) {
				set_signal_status(effect, MAYBE_DIRTY);
			}

			if (is_dirty(effect)) {
				update_effect(effect);
			}

			token.ran = false;
		}
	});
}

/**
 * @param {() => void | (() => void)} fn
 * @returns {Effect}
 */
export function async_effect(fn) {
	return create_effect(ASYNC | EFFECT_PRESERVED, fn);
}

/**
 * @param {() => void | (() => void)} fn
 * @returns {Effect}
 */
export function render_effect(fn, flags = 0) {
	return create_effect(flags, fn);
}

/**
 * @param {(...expressions: any) => void | (() => void)} fn
 * @param {Array<() => any>} sync
 * @param {Array<() => Promise<any>>} async
 * @param {Blocker[]} blockers
 */
export function template_effect(fn, sync = [], async = [], blockers = []) {
	flatten(blockers, sync, async, (values) => {
		create_effect(0, () => {
			fn(...values.map(get));
		});
	});
}

/**
 * Like `template_effect`, but with an effect which is deferred until the batch commits
 * @param {(...expressions: any) => void | (() => void)} fn
 * @param {Array<() => any>} sync
 * @param {Array<() => Promise<any>>} async
 * @param {Blocker[]} blockers
 */
export function deferred_template_effect(fn, sync = [], async = [], blockers = []) {
	flatten(blockers, sync, async, (values) => {
		create_effect(EFFECT, () => fn(...values.map(get)));
	});
}

/**
 * @param {() => void | (() => void)} fn
 * @param {number} flags
 */
export function block(fn, flags = 0) {
	var effect = create_effect(BLOCK_EFFECT | flags, fn);
	if (DEV) {
		effect.dev_stack = dev_stack;
	}
	return effect;
}

/**
 * @param {(() => void)} fn
 * @param {number} flags
 */
export function managed(fn, flags = 0) {
	var effect = create_effect(MANAGED_EFFECT | flags, fn);
	if (DEV) {
		effect.dev_stack = dev_stack;
	}
	return effect;
}

/**
 * @param {(() => void)} fn
 */
export function branch(fn) {
	return create_effect(BRANCH_EFFECT | EFFECT_PRESERVED, fn);
}

/**
 * @param {Effect} effect
 */
export function execute_effect_teardown(effect) {
	var teardown = effect.teardown;
	if (teardown !== null) {
		// Destroying the effect from its own teardown must not call it again.
		effect.teardown = null;

		const previously_destroying_effect = is_destroying_effect;
		const previous_teardown_version = teardown_version;
		const previous_teardown_context = teardown_context;
		const previous_reaction = active_reaction;
		set_is_destroying_effect(true);
		set_active_reaction(null);
		try {
			teardown.call(null);
		} catch (error) {
			// Route teardown errors through the boundary system so that a live
			// ancestor <svelte:boundary> can handle them. Boundaries that are
			// themselves mid-teardown are skipped by invoke_error_boundary.
			invoke_error_boundary(error, effect.parent);
		} finally {
			set_is_destroying_effect(previously_destroying_effect, previous_teardown_version);
			set_teardown_context(previous_teardown_context);
			set_active_reaction(previous_reaction);
		}
	}
}

/**
 * @param {Effect} signal
 * @param {boolean} remove_dom
 * @param {Effect | null} after Only destroy children added after this effect
 * @returns {void}
 */
export function destroy_effect_children(signal, remove_dom = false, after = null) {
	var effect = after === null ? signal.first : after.next;
	if (after === null) signal.first = signal.last = null;

	while (effect !== null) {
		abort_all(effect);

		var next = effect.next;

		if ((effect.f & ROOT_EFFECT) !== 0) {
			if (after !== null) unlink_effect(effect);
			detach_root_effect(effect);
		} else {
			destroy_effect(effect, remove_dom);
		}

		effect = next;
	}
}

/**
 * @param {Effect} signal
 * @returns {void}
 */
export function destroy_block_effect_children(signal) {
	var effect = signal.first;

	while (effect !== null) {
		var next = effect.next;

		if ((effect.f & ROOT_EFFECT) !== 0) {
			// the block keeps its branches, so take the root out of the list
			unlink_effect(effect);
			detach_root_effect(effect);
		} else if ((effect.f & BRANCH_EFFECT) === 0) {
			destroy_effect(effect);
		}

		effect = next;
	}
}

/**
 * Turns a child root effect into an independent root when the effect it was
 * created in is destroyed or re-run. If the root was already marked for the
 * active traversal pass, enqueue it so this pass still traverses it.
 * @param {Effect} effect
 */
function detach_root_effect(effect) {
	effect.parent = effect.prev = effect.next = null;
	enqueue_detached_root(effect);
}

/**
 * @param {Effect} effect
 * @param {boolean} [remove_dom]
 * @returns {void}
 */
export function destroy_effect(effect, remove_dom = true) {
	var removed = false;

	var previous_renderer = custom_renderers_flag ? push_renderer(effect.r) : null;

	try {
		if (remove_dom && effect.nodes !== null && effect.nodes.end !== null) {
			remove_effect_dom(effect.nodes.start, /** @type {TemplateNode} */ (effect.nodes.end));
			removed = true;
		}

		effect.f |= DESTROYING;
		destroy_effect_children(effect, remove_dom && !removed);
		remove_reactions(effect);

		var transitions = effect.nodes && effect.nodes.t;

		if (transitions !== null) {
			for (const transition of transitions) {
				transition.stop();
			}
		}

		execute_effect_teardown(effect);
	} finally {
		// nothing below interacts with the renderer
		if (custom_renderers_flag) pop_renderer(previous_renderer);
	}

	effect.f ^= DESTROYING;
	effect.f |= DESTROYED;

	var parent = effect.parent;

	// If the parent doesn't have any children, then skip this work altogether
	if (parent !== null && parent.first !== null) {
		unlink_effect(effect);
	}

	if (DEV) {
		effect.component_function = null;
	}

	// `first` and `child` are nulled out in destroy_effect_children
	// we don't null out `parent` so that error propagation can work correctly
	effect.next =
		effect.prev =
		effect.teardown =
		effect.ctx =
		effect.deps =
		effect.dv =
		effect.edges =
		effect.fn =
		effect.nodes =
		effect.ac =
		effect.b =
		effect.r =
			null;
}

/**
 *
 * @param {TemplateNode | null} node
 * @param {TemplateNode} end
 */
export function remove_effect_dom(node, end) {
	while (node !== null) {
		/** @type {TemplateNode | null} */
		var next = node === end ? null : get_next_sibling(node);

		remove_node(/** @type {ChildNode} */ (node));
		node = next;
	}
}

/**
 * Detach an effect from the effect tree, freeing up memory and
 * reducing the amount of work that happens on subsequent traversals
 * @param {Effect} effect
 */
export function unlink_effect(effect) {
	var parent = effect.parent;
	var prev = effect.prev;
	var next = effect.next;

	if (prev !== null) prev.next = next;
	if (next !== null) next.prev = prev;

	if (parent !== null) {
		if (parent.first === effect) parent.first = next;
		if (parent.last === effect) parent.last = prev;
	}

	// A derived can still reference this effect and destroy it after it has been unlinked.
	effect.prev = effect.next = null;
}

/**
 * When a block effect is removed, we don't immediately destroy it or yank it
 * out of the DOM, because it might have transitions. Instead, we 'pause' it.
 * It stays around (in memory, and in the DOM) until outro transitions have
 * completed, and if the state change is reversed then we _resume_ it.
 * The subtree is inert during the outro. If another batch needs it afterwards,
 * it resumes updating offscreen without playing its intros.
 * @param {Effect} effect
 * @param {() => void} [callback]
 * @param {boolean} [destroy]
 * @param {boolean} [sync] throw an error from an `out:` function right away, rather than once the update is done
 */
export function pause_effect(effect, callback, destroy = true, sync = processing_batch === null) {
	/** @type {TransitionManager[]} */
	var transitions = [];

	/** @type {unknown[] | null} */
	var errors = null;

	effect.f |= PAUSED;
	pause_children(effect, transitions, true);

	var fn = () => {
		if (destroy) destroy_effect(effect);
		if (callback) callback();
	};

	var remaining = transitions.length;

	if (remaining > 0) {
		var context = teardown_context;

		var check = () => {
			if (!--remaining) {
				var previous_context = teardown_context;

				try {
					if (context) {
						// Other outros can share this context, and state may have changed
						// since its derived values were cached.
						context.derived_cache?.clear();
						set_teardown_context(context);
					}
					fn();
				} finally {
					if (context) set_teardown_context(previous_context);
				}
			}
		};

		for (var transition of transitions) {
			try {
				transition.out(check);
			} catch (error) {
				// the last outro finished at once, and destroying the effect threw, as it would without outros
				if (remaining === 0) throw error;
				(errors ??= []).push(error);
			}
		}

		if (errors !== null) {
			// a throwing `out:` function never starts its outro, so let its element go as if it had
			// none, once the other outros have started
			for (var i = 0, failed = errors.length; i < failed; i += 1) {
				try {
					check();
				} catch (error) {
					// e.g. a teardown that throws once the branch is destroyed
					errors.push(error);
				}
			}

			// Then throw. During an update, wait until it is done, so that the rest of it (other
			// blocks, effects of new content) isn't cut short, unless the block that is pausing the
			// effect is running and passes the error to a boundary that handles it
			var later = !sync && !(active_effect === effect.parent && has_error_handler(effect.parent));

			for (i = later ? 0 : 1; i < errors.length; i += 1) {
				let error = errors[i];
				queueMicrotask(() => {
					throw error;
				});
			}

			if (!later) throw errors[0];
		}
	} else {
		fn();
	}
}

/**
 * @param {Effect | null} effect
 */
function has_error_handler(effect) {
	while (effect !== null) {
		if ((effect.f & BOUNDARY_EFFECT) !== 0 && (effect.f & (DESTROYED | DESTROYING)) === 0) {
			if (/** @type {Boundary} */ (effect.b).handles_errors()) return true;
		}

		effect = effect.parent;
	}

	return false;
}

/**
 * @param {Effect} effect
 * @param {TransitionManager[]} transitions
 * @param {boolean} local
 */
function pause_children(effect, transitions, local) {
	if ((effect.f & INERT) !== 0) return;
	effect.f ^= INERT;

	var t = effect.nodes && effect.nodes.t;

	if (t !== null) {
		for (const transition of t) {
			if (transition.is_global || local) {
				transitions.push(transition);
			}
		}
	}

	var child = effect.first;

	while (child !== null) {
		var sibling = child.next;

		// Root effects outlive their parent. Offscreen branches belong to other batches.
		// Neither should become inert or take part in this outro.
		if ((child.f & (ROOT_EFFECT | EFFECT_OFFSCREEN)) === 0) {
			var transparent =
				(child.f & EFFECT_TRANSPARENT) !== 0 ||
				// If this is a branch effect without a block effect parent,
				// it means the parent block effect was pruned. In that case,
				// transparency information was transferred to the branch effect.
				((child.f & BRANCH_EFFECT) !== 0 && (effect.f & BLOCK_EFFECT) !== 0);
			// TODO we don't need to call pause_children recursively with a linked list in place
			// it's slightly more involved though as we have to account for `transparent` changing
			// through the tree.
			pause_children(child, transitions, transparent ? local : false);
		}

		child = sibling;
	}
}

/**
 * The opposite of `pause_effect`. We call this if (for example)
 * `x` becomes falsy then truthy: `{#if x}...{/if}`
 * @param {Effect} effect
 */
export function resume_effect(effect) {
	if ((effect.f & (PAUSED | INERT)) === 0) return;

	// Offscreen branches resume reactivity immediately, but stay PAUSED until
	// their controller puts them back onscreen and plays their intros.
	var intro = (effect.f & EFFECT_OFFSCREEN) === 0;
	if (intro) effect.f &= ~PAUSED;
	resume_children(effect, true, intro);
}

/**
 * @param {Effect} effect
 * @param {boolean} local
 * @param {boolean} intro
 */
function resume_children(effect, local, intro) {
	effect.f &= ~INERT;

	// If a dependency of this effect may have changed while it was paused,
	// schedule the effect to update. we don't use `is_dirty`
	// here because we don't want to eagerly recompute a derived like
	// `{#if foo}{foo.bar()}{/if}` if `foo` is now `undefined`.
	// Even clean pending boundaries need another readiness check after resuming.
	var needs_reveal = async_mode_flag && (effect.f & BOUNDARY_EFFECT) !== 0 && effect.b?.is_pending;

	if ((effect.f & (DIRTY | MAYBE_DIRTY)) !== 0 || needs_reveal) {
		// Assumption: This happens during the commit phase of the batch, causing another flush, but it's safe
		Batch.ensure().schedule(effect, MAYBE_DIRTY);
	}

	var child = effect.first;

	while (child !== null) {
		var sibling = child.next;
		var transparent = (child.f & EFFECT_TRANSPARENT) !== 0 || (child.f & BRANCH_EFFECT) !== 0;
		// TODO we don't need to call resume_children recursively with a linked list in place
		// it's slightly more involved though as we have to account for `transparent` changing
		// through the tree.
		// Independently paused subtrees are resumed by their own controller.
		if ((child.f & (PAUSED | ROOT_EFFECT | EFFECT_OFFSCREEN)) === 0) {
			resume_children(child, transparent ? local : false, intro);
		}
		child = sibling;
	}

	var t = effect.nodes && effect.nodes.t;

	if (intro && t !== null) {
		for (const transition of t) {
			if (transition.is_global || local) {
				transition.in();
			}
		}
	}
}

/**
 * @param {Effect} effect
 * @param {DocumentFragment} fragment
 */
export function move_effect(effect, fragment) {
	if (!effect.nodes) return;

	var previous_renderer = custom_renderers_flag ? push_renderer(effect.r) : null;

	try {
		/** @type {TemplateNode | null} */
		var node = effect.nodes.start;
		var end = effect.nodes.end;

		while (node !== null) {
			/** @type {TemplateNode | null} */
			var next = node === end ? null : get_next_sibling(node);

			append_child(fragment, node);
			node = next;
		}
	} finally {
		if (custom_renderers_flag) pop_renderer(previous_renderer);
	}
}
