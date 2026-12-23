import { hydrating } from '../hydration.js';
import { clear_text_content, get_first_child } from '../operations.js';
import { queue_micro_task } from '../task.js';
import { FORM_RESET_HANDLER } from '../../constants.js';

/**
 * @param {HTMLElement} dom
 * @param {boolean} value
 * @returns {void}
 */
export function autofocus(dom, value) {
	if (value) {
		const body = document.body;
		dom.autofocus = true;

		queue_micro_task(() => {
			if (document.activeElement === body) {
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

/** @type {WeakSet<Node>} */
const form_reset_roots = new WeakSet();

/** @type {WeakSet<Event>} */
const pending_resets = new WeakSet();

/** @param {Node} root */
export function add_form_reset_listener(root = document) {
	if (!form_reset_roots.has(root)) {
		form_reset_roots.add(root);
		// The root of a detached element can be a form, where a control named `addEventListener` shadows the method
		EventTarget.prototype.addEventListener.call(
			root,
			'reset',
			(evt) => {
				// An event can pass through several roots, e.g. the shadow root a form is slotted into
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
						// A control named `elements` can shadow the form's collection.
						var elements = /** @type {HTMLFormControlsCollection} */ (
							Reflect.get(HTMLFormElement.prototype, 'elements', form)
						);
						for (const e of elements) {
							/** @type {any} */ (e)[FORM_RESET_HANDLER]?.();
						}
					}
				});
			},
			// In the capture phase to guarantee we get noticed of it (no possibility of stopPropagation)
			{ capture: true }
		);
	}
}
