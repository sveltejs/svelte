import { hydrating } from '../hydration.js';
import { clear_text_content, get_first_child, add_event_listener } from '../operations.js';
import { queue_micro_task } from '../task.js';
import { FORM_RESET_HANDLER, HYDRATION_FORM_STATE } from '../../constants.js';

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
	if (hydrating) {
		/** @type {any} */ (dom)[HYDRATION_FORM_STATE] = true;

		if (get_first_child(dom) !== null) {
			clear_text_content(dom);
		}
	}
}

let listening_to_form_reset = false;

export function add_form_reset_listener() {
	if (!listening_to_form_reset) {
		listening_to_form_reset = true;
		add_event_listener(
			document,
			'reset',
			(evt) => {
				if (!(evt.target instanceof HTMLFormElement)) return;

				const form = evt.target;

				// Needs to happen one tick later or else the dom properties of the form
				// elements have not updated to their reset values yet
				Promise.resolve().then(function callback() {
					// Native events can run microtasks between listeners, before a later
					// listener cancels the reset. Wait until dispatch has finished.
					if (evt.eventPhase !== Event.NONE) {
						setTimeout(callback);
						return;
					}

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
