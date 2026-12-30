/** @type {Set<string>} */
export const all_registered_events = new Set();

/** @type {Set<(events: Array<string>) => void>} */
export const root_event_handles = new Set();

/**
 * Notified of form resets on every root. Since this is only assigned in `listen_to_form_reset`, bundlers
 * treat it as `null` when that isn't bundled, and remove the code it guards from apps that don't need it.
 * It must be the first operand of those guards so that they can be folded away
 * @type {null | ((event: Event) => void)}
 */
export let form_reset_handler = null;

/**
 * `reset` events are not composed, so `document` never sees those from inside a shadow root.
 * Listening on every root (i.e. also on the `mount` targets) catches them
 * @param {(event: Event) => void} handler
 */
export function listen_to_form_reset(handler) {
	if (form_reset_handler === null) {
		form_reset_handler = handler;
		// The first root only starts listening after rendering, but forms can be reset before that
		Node.prototype.addEventListener.call(document, 'reset', handler, true);
		delegate(['reset']);
	}
}

/**
 * @param {Array<string>} events
 * @returns {void}
 */
export function delegate(events) {
	for (var i = 0; i < events.length; i++) {
		all_registered_events.add(events[i]);
	}

	for (var fn of root_event_handles) {
		fn(events);
	}
}
