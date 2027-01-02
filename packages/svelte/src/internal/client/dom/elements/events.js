import { teardown } from '../../reactivity/effects.js';
import { array_from, define_property } from '../../../shared/utils.js';
import { is_passive_event } from '../../../../utils.js';
import { hydrating } from '../hydration.js';
import { FILENAME } from '../../../../constants.js';
import * as w from '../../warnings.js';
import { BOUND_EVENTS } from '../../constants.js';
import {
	active_effect,
	active_reaction,
	set_active_effect,
	set_active_reaction
} from '../../runtime.js';
import { without_reactive_context } from './bindings/shared.js';
import {
	remove_attribute,
	dispatch_event,
	add_event_listener,
	remove_event_listener
} from '../operations.js';
import { current_renderer } from '../../custom-renderer/state.js';
import { all_registered_events, form_reset_handler, root_event_handles } from './event-roots.js';

export { delegate } from './event-roots.js';

/**
 * Used on elements, as a map of event type -> event handler,
 * and on events themselves to track which element handled an event
 */
export const event_symbol = Symbol('events');

// Tracks whether the last handled boundary was disabled when the event reached it.
const handled_at_disabled = Symbol('handled_at_disabled');

// The native listener boundary at which a delegated descendant stopped propagation.
const propagation_stopped_at = Symbol('propagation stopped at');

/**
 * SSR adds onload and onerror attributes to catch those events before the hydration.
 * This function detects those cases, removes the attributes and replays the events.
 * @param {HTMLElement} dom
 */
export function replay_events(dom) {
	// custom renderers safe since it immediately returns if not hydrating
	if (!hydrating) return;

	remove_attribute(dom, 'onload');
	remove_attribute(dom, 'onerror');
	// @ts-expect-error
	const event = dom.__e;
	if (event !== undefined) {
		// @ts-expect-error
		dom.__e = undefined;
		queueMicrotask(() => {
			if (dom.isConnected) {
				dispatch_event(dom, event);
			}
		});
	}
}

/**
 * @param {string} event_name
 * @param {EventTarget} dom
 * @param {EventListener} [handler]
 * @param {AddEventListenerOptions} [options]
 */
export function create_event(event_name, dom, handler, options = {}) {
	// Capture whether a custom renderer is active at creation time (during mount),
	// since `renderer` will be null when the event actually fires
	var is_custom_renderer = current_renderer != null;

	/**
	 * @this {EventTarget}
	 * @param  {...any} args
	 */
	function target_handler(...args) {
		if (is_custom_renderer) {
			// Custom renderers don't use DOM event propagation/delegation,
			// so just call the handler directly
			return without_reactive_context(() => {
				return handler?.apply(this, /** @type {any} */ (args));
			});
		}
		var event = /** @type {Event} */ (args[0]);
		if (!options.capture) {
			// Only call in the bubble phase, else delegated events would be called before the capturing events
			handle_event_propagation.call(dom, event);
		}
		// Native stopPropagation() does not stop other listeners on the same element.
		// Only skip this callback if a delegated descendant stopped before reaching it.
		// @ts-expect-error
		if (options.capture || event[propagation_stopped_at] !== dom) {
			return without_reactive_context(() => {
				return handler?.call(this, event);
			});
		}
	}

	add_event_listener(dom, event_name, target_handler, options);

	return target_handler;
}

/**
 * Attaches an event handler to an element and returns a function that removes the handler. Using this
 * rather than `addEventListener` will preserve the correct order relative to handlers added declaratively
 * (with attributes like `onclick`), which use event delegation for performance reasons
 *
 * @param {EventTarget} element
 * @param {string} type
 * @param {EventListener} handler
 * @param {AddEventListenerOptions} [options]
 */
export function on(element, type, handler, options = {}) {
	var target_handler = create_event(type, element, handler, options);

	return () => {
		remove_event_listener(element, type, target_handler, options);
	};
}

/**
 * @param {string} event_name
 * @param {Element} dom
 * @param {EventListener} [handler]
 * @param {boolean} [capture]
 * @param {boolean} [passive]
 * @returns {void}
 */
export function event(event_name, dom, handler, capture, passive) {
	var options = { capture, passive };
	var target_handler = create_event(event_name, dom, handler, options);

	if (
		// if there's a renderer we will never add to body, window or document.
		current_renderer == null &&
		(dom === document.body ||
			// @ts-ignore
			dom === window ||
			// @ts-ignore
			dom === document ||
			// Firefox has quirky behavior, it can happen that we still get "canplay" events when the element is already removed
			(typeof HTMLMediaElement !== 'undefined' && dom instanceof HTMLMediaElement))
	) {
		teardown(() => {
			remove_event_listener(dom, event_name, target_handler, options);
		});
	}
}

/**
 * Like `event`, but for events that bindings on the same element listen to as well. The bindings
 * don't add listeners of their own (see `add_binding_listener`), they are updated right before the
 * handler is called. Using a single listener matters, because the browser flushes microtasks between
 * two listeners, in which case an updated binding could destroy the element before the handler runs
 * @param {string} event_name
 * @param {Element} dom
 * @param {EventListener} [handler]
 * @returns {void}
 */
export function bound_event(event_name, dom, handler) {
	/** @type {Set<(event: Event) => void>} */
	var bindings = new Set();

	// @ts-expect-error
	(dom[BOUND_EVENTS] ??= {})[event_name] = bindings;

	event(
		event_name,
		dom,
		/** @this {EventTarget} */
		function (event) {
			for (var update of bindings) {
				try {
					update(event);
				} catch (error) {
					// as with separate listeners, an error must not prevent the others from running
					queueMicrotask(() => {
						throw error;
					});
				}
			}

			return handler?.call(this, event);
		}
	);
}

/**
 * @param {string} event_name
 * @param {Element} element
 * @param {EventListener} [handler]
 * @returns {void}
 */
export function delegated(event_name, element, handler) {
	// @ts-expect-error
	(element[event_symbol] ??= {})[event_name] = handler;

	// Most delegated event types never have a handler on a disable-able element.
	// Add capture listeners for a type only when such a handler is registered.
	if (handler != null && 'disabled' in element && !capture_event_types.has(event_name)) {
		capture_event_types.add(event_name);
		for (var [node, counts] of delegated_listeners) {
			if (counts.has(event_name)) {
				Node.prototype.addEventListener.call(node, event_name, capture_delegated_event, {
					capture: true,
					passive: true
				});
			}
		}
	}
}

/**
 * How many delegation roots are listening to each event type on each node
 * @type {Map<EventTarget, Map<string, number>>}
 */
const delegated_listeners = new Map();

/** @type {Set<string>} */
const capture_event_types = new Set();

/**
 * Records the enabled state of delegated form controls before listeners can
 * change it during dispatch. Weak keys avoid retaining the event or its path.
 * @type {WeakMap<Event, WeakMap<EventTarget, boolean>>}
 */
const enabled_at_capture = new WeakMap();

/**
 * @this {EventTarget}
 * @param {Event} event
 */
function capture_delegated_event(event) {
	var path = event.composedPath?.() || [];

	// An event object can be dispatched again. The outermost registered
	// capture listener starts a new snapshot; inner roots can add nodes
	// not exposed in an outer composedPath (for example a closed shadow root).
	for (var i = path.length - 1; i >= 0; i--) {
		var boundary = path[i];
		if (delegated_listeners.get(boundary)?.has(event.type)) {
			if (boundary === this) enabled_at_capture.delete(event);
			break;
		}
	}

	var enabled = enabled_at_capture.get(event);

	for (var node of path) {
		// @ts-expect-error
		if (!('disabled' in node) || node[event_symbol]?.[event.type] == null || enabled?.has(node)) {
			continue;
		}

		if (!enabled) {
			enabled = new WeakMap();
			enabled_at_capture.set(event, enabled);
		}

		enabled.set(node, !(/** @type {any} */ (node).disabled));
	}
}

/**
 * Makes `target` a root for delegated events: listens on `target` and on `document`
 * for every delegated event type, including types registered later, and dispatches
 * them to the handlers set with `delegated(...)`. Used for `mount`/`hydrate` targets,
 * and for DOM containers that DOM content is rendered into from a custom renderer.
 *
 * This always uses DOM prototype methods directly (rather than renderer-aware operations),
 * since named form controls can shadow instance methods, and it may be torn down
 * while a custom renderer is active. The methods come from `Node` because the global
 * `EventTarget` can be the one from Node.js, which rejects jsdom nodes.
 * @param {EventTarget} target
 * @returns {() => void} stops listening
 */
export function listen_to_delegated_events(target) {
	/** @type {Set<string>} */
	var registered_events = new Set();

	/** @param {Array<string>} events */
	var event_handle = (events) => {
		for (var i = 0; i < events.length; i++) {
			var event_name = events[i];

			if (form_reset_handler !== null && event_name === 'reset') {
				// `reset` can't leave a shadow root, and the form can be outside the target, so we also need
				// the root node. These listeners are never removed, because elements that were moved into the
				// same root may rely on them. Adding the same listener twice has no effect
				for (const node of [target, Node.prototype.getRootNode.call(target)]) {
					// In the capture phase to guarantee we get noticed of it (no possibility of stopPropagation)
					Node.prototype.addEventListener.call(node, event_name, form_reset_handler, true);
				}
				continue;
			}

			if (registered_events.has(event_name)) continue;
			registered_events.add(event_name);

			var passive = is_passive_event(event_name);

			// Add the event listener to both the target and the document.
			// The target listener ensures we catch events from within in case
			// the outer content stops propagation of the event.
			//
			// The document listener ensures we catch events that originate from elements that were
			// manually moved outside of the target (e.g. via manual portals).
			for (const node of [target, document]) {
				var counts = delegated_listeners.get(node);

				if (counts === undefined) {
					counts = new Map();
					delegated_listeners.set(node, counts);
				}

				var count = counts.get(event_name);

				if (count === undefined) {
					if (capture_event_types.has(event_name)) {
						Node.prototype.addEventListener.call(node, event_name, capture_delegated_event, {
							capture: true,
							passive: true
						});
					}
					Node.prototype.addEventListener.call(node, event_name, handle_event_propagation, {
						passive
					});
					counts.set(event_name, 1);
				} else {
					counts.set(event_name, count + 1);
				}
			}
		}
	};

	event_handle(array_from(all_registered_events));
	root_event_handles.add(event_handle);

	return () => {
		for (var event_name of registered_events) {
			for (const node of [target, document]) {
				var counts = /** @type {Map<string, number>} */ (delegated_listeners.get(node));
				var count = /** @type {number} */ (counts.get(event_name));

				if (--count == 0) {
					if (capture_event_types.has(event_name)) {
						Node.prototype.removeEventListener.call(
							node,
							event_name,
							capture_delegated_event,
							true
						);
					}
					Node.prototype.removeEventListener.call(node, event_name, handle_event_propagation);
					counts.delete(event_name);

					if (counts.size === 0) {
						delegated_listeners.delete(node);
					}
				} else {
					counts.set(event_name, count);
				}
			}
		}

		root_event_handles.delete(event_handle);
	};
}

// used to store the reference to the currently propagated event
// to prevent garbage collection between microtasks in Firefox (<= 141)
// If the event object is GCed too early, the expando __root property
// set on the event object is lost, causing the event delegation
// to process the event twice
let last_propagated_event = null;

// whether a task is already queued to clear `last_propagated_event`
let last_propagated_event_clear_scheduled = false;

/**
 * @this {EventTarget}
 * @param {Event} event
 * @returns {void}
 */
export function handle_event_propagation(event) {
	// this function is custom renderers safe since it's invoked in `mount`
	var handler_element = this;
	var was_disabled = !!(/** @type {any} */ (handler_element).disabled);
	var was_stopped = event.cancelBubble;

	// Another listener at this boundary may already have dispatched the delegated
	// handler that stopped propagation. Do not dispatch it again.
	// @ts-expect-error
	if (was_stopped && event[propagation_stopped_at] === handler_element) return;

	if (!was_stopped) {
		// The same event object may be dispatched again.
		// @ts-expect-error
		delete event[propagation_stopped_at];
	}

	var owner_document = /** @type {Node} */ (handler_element).ownerDocument;
	var event_name = event.type;
	var path = event.composedPath?.() || [];
	var current_target = /** @type {null | Element} */ (path[0] || event.target);

	last_propagated_event = event;

	// The reference is only needed while the event can still reach another
	// delegated root, i.e. during the current (synchronous) dispatch and its
	// microtask checkpoints. Clearing it in a later task preserves the
	// Firefox workaround while making sure the slot doesn't retain the last
	// event forever — through `event.target` it would otherwise keep the
	// entire detached subtree of whatever the user last clicked in alive
	// until the next delegated event happens to arrive.
	if (!last_propagated_event_clear_scheduled) {
		last_propagated_event_clear_scheduled = true;
		setTimeout(() => {
			last_propagated_event_clear_scheduled = false;
			last_propagated_event = null;
		});
	}

	// composedPath contains list of nodes the event has propagated through.
	// We check `event_symbol` to skip all nodes below it in case this is a
	// parent of the `event_symbol` node, which indicates that there's nested
	// mounted apps. In this case we don't want to trigger events multiple times.
	var path_idx = 0;

	// the `last_propagated_event === event` check is redundant, but
	// without it the variable will be DCE'd and things will
	// fail mysteriously in Firefox
	// @ts-expect-error is added below
	var handled_at = last_propagated_event === event && event[event_symbol];
	// @ts-expect-error
	var handled_at_was_disabled = event[handled_at_disabled];

	if (handled_at) {
		var at_idx = path.indexOf(handled_at);
		if (
			at_idx !== -1 &&
			(handler_element === document || handler_element === /** @type {any} */ (window))
		) {
			// This is the fallback document listener or a window listener, but the event was already handled
			// -> ignore, but set handle_at to document/window so that we're resetting the event
			// chain in case someone manually dispatches the same event object again.
			// @ts-expect-error
			event[event_symbol] = handler_element;
			// @ts-expect-error
			event[handled_at_disabled] = was_disabled;
			return;
		}

		// We're deliberately not skipping if the index is higher, because
		// someone could create an event programmatically and emit it multiple times,
		// in which case we want to handle the whole propagation chain properly each time.
		// (this will only be a false negative if the event is dispatched multiple times and
		// the fallback document listener isn't reached in between, but that's super rare)
		var handler_idx = path.indexOf(handler_element);
		if (handler_idx === -1) {
			// handle_idx can theoretically be -1 (happened in some JSDOM testing scenarios with an event listener on the window object)
			// so guard against that, too, and assume that everything was handled at this point.
			return;
		}

		if (at_idx <= handler_idx) {
			path_idx = at_idx;
		}
	}

	current_target = /** @type {Element} */ (path[path_idx] || event.target);
	// there can only be one delegated event per element, and we either already handled the current target,
	// or this is the very first target in the chain which has a non-delegated listener, in which case it's safe
	// to handle a possible delegated event on it later (through the root delegation listener for example).
	if (current_target === handler_element) return;

	// Proxy currentTarget to correct target
	define_property(event, 'currentTarget', {
		configurable: true,
		get() {
			return current_target || owner_document;
		}
	});

	// This started because of Chromium issue https://chromestatus.com/feature/5128696823545856,
	// where removal or moving of the DOM can cause sync `blur` events to fire, which can cause logic
	// to run inside the current `active_reaction`, which isn't what we want at all. However, on reflection,
	// it's probably best that all events handled by Svelte have this behaviour, as we don't really want
	// an event handler to run in the context of another reaction or effect.
	var previous_reaction = active_reaction;
	var previous_effect = active_effect;
	set_active_reaction(null);
	set_active_effect(null);

	try {
		/**
		 * @type {unknown}
		 */
		var throw_error;
		/**
		 * @type {unknown[]}
		 */
		var other_errors = [];

		while (current_target !== null) {
			if (current_target === handler_element) break;

			try {
				// @ts-expect-error
				var delegated = current_target[event_symbol]?.[event_name];

				if (
					delegated != null &&
					(!(/** @type {any} */ (current_target).disabled) ||
						// DOM could've been updated already by the time this is reached, so we check this as well
						// -> the target could not have been disabled because it emits the event in the first place
						event.target === current_target ||
						// An earlier listener on this element may have disabled it before the
						// delegated root handled the event. Only allow that case if the element
						// was enabled when the event first reached it.
						(current_target === handled_at && handled_at_was_disabled === false) ||
						// Capture also covers raw, capturing and descendant listeners.
						enabled_at_capture.get(event)?.get(current_target) === true)
				) {
					delegated.call(current_target, event);
				}
			} catch (error) {
				if (throw_error) {
					other_errors.push(error);
				} else {
					throw_error = error;
				}
			}
			if (event.cancelBubble) {
				if (!was_stopped) {
					// @ts-expect-error
					event[propagation_stopped_at] = handler_element;
				}
				break;
			}

			path_idx++;
			current_target = path_idx < path.length ? /** @type {Element} */ (path[path_idx]) : null;
		}

		if (throw_error) {
			for (let error of other_errors) {
				// Throw the rest of the errors, one-by-one on a microtask
				queueMicrotask(() => {
					throw error;
				});
			}
			throw throw_error;
		}
	} finally {
		// v8 can keep this getter alive in the event's descriptor cache after `currentTarget`
		// is deleted, so drop the reference instead of retaining the last node of the path
		current_target = null;
		// @ts-expect-error is used above
		event[event_symbol] = handler_element;
		// @ts-expect-error
		event[handled_at_disabled] = was_disabled;
		// @ts-ignore remove proxy on currentTarget
		delete event.currentTarget;
		set_active_reaction(previous_reaction);
		set_active_effect(previous_effect);
	}
}

/**
 * In dev, warn if an event handler is not a function, as it means the
 * user probably called the handler or forgot to add a `() =>`
 * @param {() => (event: Event, ...args: any) => void} thunk
 * @param {EventTarget} element
 * @param {[Event, ...any]} args
 * @param {any} component
 * @param {[number, number]} [loc]
 * @param {boolean} [remove_parens]
 */
export function apply(
	thunk,
	element,
	args,
	component,
	loc,
	has_side_effects = false,
	remove_parens = false
) {
	let handler;
	let error;

	try {
		handler = thunk();
	} catch (e) {
		error = e;
	}

	if (typeof handler !== 'function' && (has_side_effects || handler != null || error)) {
		const filename = component?.[FILENAME];
		const location = loc ? ` at ${filename}:${loc[0]}:${loc[1]}` : ` in ${filename}`;
		const phase = args[0]?.eventPhase < Event.BUBBLING_PHASE ? 'capture' : '';
		const event_name = args[0]?.type + phase;
		const description = `\`${event_name}\` handler${location}`;
		const suggestion = remove_parens ? 'remove the trailing `()`' : 'add a leading `() =>`';

		w.event_handler_invalid({ handler: description, suggestion });

		if (error) {
			throw error;
		}
	}
	handler?.apply(element, args);
}
