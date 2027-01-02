// General flags
export const DERIVED = 1 << 1;
export const EFFECT = 1 << 2;
/**
 * An effect that does not destroy its child effects when it reruns.
 * Runs as part of render effects, i.e. not eagerly as part of tree traversal or effect flushing.
 */
export const MANAGED_EFFECT = 1 << 24;
/**
 * An effect that does not destroy its child effects when it reruns (like MANAGED_EFFECT).
 * Runs eagerly as part of tree traversal or effect flushing.
 */
export const BLOCK_EFFECT = 1 << 4;
export const BRANCH_EFFECT = 1 << 5;
export const ROOT_EFFECT = 1 << 6;
export const BOUNDARY_EFFECT = 1 << 7;
/**
 * Marks the root of a paused subtree so that only its own controller can resume it.
 * A branch kept offscreen after its outro stays `PAUSED` but is no longer `INERT`:
 * it can update for pending batches without playing intros until it returns onscreen.
 */
export const PAUSED = 1 << 8;
/**
 * Indicates that a reaction is connected to an effect root — either it is an effect,
 * or it is a derived that is depended on by at least one effect. If a derived has
 * no dependents, we can disconnect it from the graph, allowing it to either be
 * GC'd or reconnected later if an effect comes to depend on it again
 */
export const CONNECTED = 1 << 9;
export const DIRTY = 1 << 11;
export const MAYBE_DIRTY = 1 << 12;
/** Prevents updates during an outro. Set on the paused root and its affected descendants. */
export const INERT = 1 << 13;
export const DESTROYED = 1 << 14;
/** Set once a reaction has run for the first time */
export const REACTION_RAN = 1 << 15;
/** Effect is in the process of getting destroyed. Can be observed in child teardown functions */
export const DESTROYING = 1 << 25;

// Flags exclusive to effects
/**
 * 'Transparent' effects do not create a transition boundary.
 * This is on a block effect 99% of the time but may also be on a branch effect if its parent block effect was pruned
 */
export const EFFECT_TRANSPARENT = 1 << 16;
export const EAGER_EFFECT = 1 << 17;
export const EFFECT_PRESERVED = 1 << 19;
/**
 * A branch created offscreen or kept there after an outro. Only batches that
 * select it can update it. Unlike a newly created branch, a retained branch
 * can also be `PAUSED` while it waits to play its intros.
 */
export const EFFECT_OFFSCREEN = 1 << 28;
/**
 * A render effect that must run after block commit callbacks, including in synchronous mode.
 * @deprecated Remove in Svelte 6 when async mode is unconditional.
 */
export const EFFECT_POST_COMMIT = 1 << 20;

// Flags used for async
export const REACTION_IS_UPDATING = 1 << 21;
export const ASYNC = 1 << 22;
/** Other batches' results must wait for an initialization script's first value. */
export const ASYNC_BUFFERED = 1 << 18;

export const ERROR_VALUE = 1 << 23;

/** A run of the reaction asked for an abort signal (see `getAbortSignal`) */
export const HAS_ABORT_CONTROLLER = 1 << 27;

// Flags exclusive to deriveds
/** The global state of the derived is a value that was assigned to it, rather than a run of it */
export const ASSIGNED = 1 << 26;

export const STATE_SYMBOL = Symbol('$state');
/** Marks component export objects, so that `proxy(...)` leaves them untouched */
export const COMPONENT_SYMBOL = Symbol('component');
export const LEGACY_PROPS = Symbol('legacy props');
export const PROXY_PATH_SYMBOL = Symbol('proxy path');
export const ATTRIBUTES_CACHE = Symbol('attributes');
export const CLASS_CACHE = Symbol('class');
export const STYLE_CACHE = Symbol('style');
export const TEXT_CACHE = Symbol('text');
export const FORM_RESET_HANDLER = Symbol('form reset');
export const BOUND_EVENTS = Symbol('bound events');
/** An anchor might change, via this symbol on the original anchor we can tell HMR about the updated anchor */
export const HMR_ANCHOR = Symbol('hmr anchor');

/** allow users to ignore aborted signal errors if `reason.name === 'StaleReactionError` */
export const STALE_REACTION = new (class StaleReactionError extends Error {
	name = 'StaleReactionError';
	message = 'The reaction that called `getAbortSignal()` was re-run or destroyed';
})();

export const IS_XHTML =
	// We gotta write it like this because after downleveling the pure comment may end up in the wrong location
	!!globalThis.document?.contentType &&
	/* @__PURE__ */ globalThis.document.contentType.includes('xml');
export const ELEMENT_NODE = 1;
export const TEXT_NODE = 3;
export const COMMENT_NODE = 8;
export const DOCUMENT_FRAGMENT_NODE = 11;

export const CUSTOM_RENDERER_NODE_TYPE_MAP = /** @type {const} */ ({
	fragment: DOCUMENT_FRAGMENT_NODE,
	element: ELEMENT_NODE,
	text: TEXT_NODE,
	comment: COMMENT_NODE
});
