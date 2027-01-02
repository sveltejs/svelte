import { hydrating } from '../hydration.js';
import { clear_text_content, get_first_child } from '../operations.js';
import { listen_to_form_reset } from './event-roots.js';
import { queue_micro_task } from '../task.js';
import { FORM_RESET_HANDLER } from '../../constants.js';

/**
 * @param {HTMLElement} dom
 * @param {unknown} value
 * @returns {void}
 */
export function autofocus(dom, value) {
	// An empty string represents a present boolean attribute, as in SSR.
	const enabled = value === '' || Boolean(value);
	dom.autofocus = enabled;

	if (enabled) {
		const body = document.body;

		queue_micro_task(() => {
			if (document.activeElement === body && dom.autofocus) {
				dom.focus();
			}
		});
	}
}

/**
 * The child of a textarea actually corresponds to the defaultValue property, so we need
 * to remove it upon hydration to avoid a bug when someone resets the form value.
 * @param {HTMLTextAreaElement} dom
 * @returns {void}
 */
export function remove_textarea_child(dom) {
	if (hydrating && get_first_child(dom) !== null) {
		clear_text_content(dom);
	}
}

// A control named `elements` can shadow the form's collection.
/** @param {HTMLFormElement} form */
export function get_form_elements(form) {
	return /** @type {HTMLFormControlsCollection} */ (
		Reflect.get(HTMLFormElement.prototype, 'elements', form)
	);
}

/** @type {WeakSet<Event>} */
const pending_resets = new WeakSet();

export function add_form_reset_listener() {
	listen_to_form_reset(handle_form_reset);
}

/**
 * Catches resets of elements that were moved into a shadow root after they were mounted.
 * There's no need to track these listeners, because adding the same one twice has no effect
 * @param {Element} element
 */
export function add_root_reset_listener(element) {
	var root = Node.prototype.getRootNode.call(element);

	if (root !== document) {
		// if the element is detached the root can be a form, whose controls can shadow `addEventListener`
		Node.prototype.addEventListener.call(root, 'reset', handle_form_reset, true);
	}
}

/** @param {Event} evt */
function handle_form_reset(evt) {
	// The same event can pass through several roots, e.g. `document` and a `mount` target
	if (!(evt.target instanceof HTMLFormElement) || pending_resets.has(evt)) return;

	const form = evt.target;
	pending_resets.add(evt);

	// Needs to happen one tick later or else the dom properties of the form
	// elements have not updated to their reset values yet
	Promise.resolve().then(function callback() {
		// Native events can run microtasks between listeners, before a later
		// listener cancels the reset. Wait until dispatch has finished.
		if (evt.eventPhase !== Event.NONE) {
			setTimeout(callback);
			return;
		}

		pending_resets.delete(evt);

		if (!evt.defaultPrevented) {
			for (const e of get_form_elements(form)) {
				/** @type {any} */ (e)[FORM_RESET_HANDLER]?.();
			}
		}
	});
}
