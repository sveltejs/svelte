/** @import { Effect } from '#client' */
import { get_descriptor, is_array } from '../../../../shared/utils.js';
import { get_proxied_value, proxy } from '../../../proxy.js';
import { teardown } from '../../../reactivity/effects.js';
import {
	active_effect,
	active_reaction,
	set_active_effect,
	set_active_reaction
} from '../../../runtime.js';
import { BOUND_EVENTS, FORM_RESET_HANDLER } from '../../../constants.js';
import { add_form_reset_listener, add_root_reset_listener } from '../misc.js';
import { current_batch, view_batch } from '../../../reactivity/batch.js';

/** @param {Effect} [binding] */
export function mark_binding(binding = /** @type {Effect} */ (active_effect)) {
	if (current_batch !== null) {
		(current_batch.bindings ??= new Map()).set(binding, true);
	}
}

/**
 * Don't echo a focused control's own edit. A later edit must be protected even
 * while blurred, since focus can return before that edit commits.
 * @param {HTMLElement} element
 */
export function is_pending_binding(element) {
	var binding = /** @type {Effect} */ (active_effect);
	if (view_batch === null) return false;
	if (view_batch.bindings?.get(binding) && element === document.activeElement) return true;

	for (var batch = view_batch.next; batch !== null; batch = batch.next) {
		if (batch.bindings?.has(binding)) return true;
	}

	return false;
}

/**
 * Adds the listener of a binding. If the element has an event attribute for the same event,
 * the handler is called by the listener of that attribute instead (see `bound_event`)
 * @param {EventTarget} target
 * @param {string} name
 * @param {(event?: Event) => void} handler
 */
export function add_binding_listener(target, name, handler) {
	var handlers = /** @type {any} */ (target)[BOUND_EVENTS]?.[name];

	if (handlers) {
		handlers.add(handler);
	} else {
		target.addEventListener(name, handler);
	}
}

/**
 * @param {EventTarget} target
 * @param {string} name
 * @param {(event?: Event) => void} handler
 */
export function remove_binding_listener(target, name, handler) {
	/** @type {any} */ (target)[BOUND_EVENTS]?.[name]?.delete(handler);
	target.removeEventListener(name, handler);
}

/**
 * Fires the handler once immediately (unless corresponding arg is set to `false`),
 * then listens to the given events until the render effect context is destroyed
 * @param {EventTarget} target
 * @param {Array<string>} events
 * @param {(event?: Event) => void} handler
 * @param {any} call_handler_immediately
 */
export function listen(target, events, handler, call_handler_immediately = true) {
	if (call_handler_immediately) {
		handler();
	}

	for (var name of events) {
		add_binding_listener(target, name, handler);
	}

	teardown(() => {
		for (var name of events) {
			remove_binding_listener(target, name, handler);
		}
	});
}

/**
 * @template T
 * @param {() => T} fn
 */
export function without_reactive_context(fn) {
	var previous_reaction = active_reaction;
	var previous_effect = active_effect;
	set_active_reaction(null);
	set_active_effect(null);
	try {
		return fn();
	} finally {
		set_active_reaction(previous_reaction);
		set_active_effect(previous_effect);
	}
}

/**
 * Listen to the given event, and then instantiate form reset listeners if not already done,
 * to notify all bindings when the form is reset
 * @param {HTMLElement} element
 * @param {string} event
 * @param {(is_reset?: true) => void} handler
 * @param {(is_reset?: true) => void} [on_reset]
 */
export function listen_to_event_and_reset_event(element, event, handler, on_reset = handler) {
	element.addEventListener(event, () => {
		// the element may have moved to a different root
		add_root_reset_listener(element);
		without_reactive_context(handler);
	});
	const prev = /** @type {any} */ (element)[FORM_RESET_HANDLER];
	if (prev) {
		// special case for checkbox that can have multiple binds (group & checked)
		/** @type {any} */ (element)[FORM_RESET_HANDLER] = () => {
			prev();
			on_reset(true);
		};
	} else {
		/** @type {any} */ (element)[FORM_RESET_HANDLER] = () => on_reset(true);
	}

	add_form_reset_listener();
}

/**
 * A deeply reactive selection may contain proxies of the original option values.
 * @param {any[]} values
 * @param {any} value
 */
export function is_selected(values, value) {
	return value !== null && typeof value === 'object'
		? values.some((item) => item === value || get_proxied_value(item) === value)
		: values.includes(value);
}

/**
 * Whether `element` has focus. Inside a shadow root, `document.activeElement`
 * is the shadow host, so ask the element's own root instead. Only a connected element's
 * root is a document or shadow root: a detached one's may be a `<form>`, whose named
 * getter can return a control called `activeElement`. Named controls can shadow the form's
 * own `isConnected` and `getRootNode` too, so read both from the prototype.
 * @param {Node | Window} element
 */
export function is_focused(element) {
	var is_connected = /** @type {PropertyDescriptor} */ (
		get_descriptor(Node.prototype, 'isConnected')
	).get;

	return (
		/** @type {() => boolean} */ (is_connected).call(element) &&
		/** @type {Document | ShadowRoot} */ (Node.prototype.getRootNode.call(element))
			.activeElement === element
	);
}

/**
 * The DOM gives us the original option values on every change. Keep the proxies
 * of options that are still selected, since they may contain edits.
 * @param {unknown} previous
 * @param {any[]} values
 */
export function proxy_selection(previous, values) {
	if (is_array(previous) && values.some((value) => value !== null && typeof value === 'object')) {
		var proxies = new Map();
		for (var item of previous) {
			var original = get_proxied_value(item);
			if (original !== item) proxies.set(original, item);
		}

		for (var i = 0; i < values.length; i++) {
			values[i] = proxies.get(values[i]) ?? values[i];
		}
	}

	return proxy(values);
}
