import { listen, without_reactive_context } from './shared.js';
import { listen_to_window_focus } from './window.js';

/**
 * @param {(activeElement: Element | null) => void} update
 * @returns {void}
 */
export function bind_active_element(update) {
	listen(document, ['focusin', 'focusout'], (event) => {
		if (event && event.type === 'focusout' && /** @type {FocusEvent} */ (event).relatedTarget) {
			// The tests still pass if we remove this, because of JSDOM limitations, but it is necessary
			// to avoid temporarily resetting to `document.body`
			return;
		}

		// Removing the focused element fires `focusout` while an effect is running
		without_reactive_context(() => update(document.activeElement));
	});
}

/** @param {(focused: boolean) => void} set */
export function bind_document_focused(set) {
	listen_to_window_focus(['focus', 'blur'], () => set(document.hasFocus()));
}

/** @param {(focused: boolean) => void} set */
export function bind_body_focused(set) {
	bind_active_element((element) => set(element === document.body));

	// Moving focus between the body and an iframe only fires window blur/focus.
	listen_to_window_focus(
		['focus', 'blur'],
		() => set(document.activeElement === document.body),
		false
	);
}
