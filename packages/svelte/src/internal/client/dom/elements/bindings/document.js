import { listen, without_reactive_context } from './shared.js';
import { listen_to_window_focus } from './window.js';

/**
 * @param {(activeElement: Element | null) => void} update
 * @returns {void}
 */
export function bind_active_element(update) {
	listen(document, ['focusin', 'focusout'], (event) => {
		if (event && event.type === 'focusout' && /** @type {FocusEvent} */ (event).relatedTarget) {
			// Wait for focusin to avoid temporarily resetting to `document.body`.
			return;
		}

		// Removing the focused element fires `focusout` while an effect is running
		without_reactive_context(() => update(document.activeElement));
	});
}

/** @param {(focused: boolean) => void} set */
export function bind_document_focused(set) {
	listen_to_window_focus(['focus', 'blur'], () => document.hasFocus(), set);
}

/** @param {(focused: boolean) => void} set */
export function bind_body_focused(set) {
	// Moving focus between the body and an iframe can fire only window blur/focus.
	var update = listen_to_window_focus(
		['focus', 'blur'],
		() => {
			var active = document.activeElement;
			// Chrome can retain the iframe as activeElement when the window loses focus.
			return active === document.body || (active?.nodeName === 'IFRAME' && !document.hasFocus());
		},
		set,
		false
	);

	bind_active_element(update);
}
