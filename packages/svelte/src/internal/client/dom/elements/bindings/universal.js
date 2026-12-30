/** @import { Effect } from '#client' */
import { render_effect, teardown } from '../../../reactivity/effects.js';
import { is_pending_removal } from '../../../reactivity/batch.js';
import { set_signal_status } from '../../../reactivity/status.js';
import { DIRTY, EFFECT_PRESERVED, INERT } from '#client/constants';
import { untrack } from '../../../runtime.js';
import { is_focused, listen } from './shared.js';

/**
 * @param {'innerHTML' | 'textContent' | 'innerText'} property
 * @param {HTMLElement} element
 * @param {() => unknown} get
 * @param {(value: unknown) => void} set
 * @returns {void}
 */
export function bind_content_editable(property, element, get, set = get) {
	element.addEventListener('input', () => {
		// @ts-ignore
		set(element[property]);
	});

	render_effect(() => {
		var value = get();

		if (element[property] !== value) {
			if (value == null) {
				// @ts-ignore
				var non_null_value = element[property];
				set(non_null_value);
			} else {
				// @ts-ignore
				element[property] = value + '';
			}
		}
	});
}

/**
 * @param {string} property
 * @param {string} event_name
 * @param {Element} element
 * @param {(value: unknown) => void} set
 * @param {() => unknown} [get]
 * @returns {void}
 */
export function bind_property(property, event_name, element, set, get) {
	var handler = () => {
		// @ts-ignore
		set(element[property]);
	};

	element.addEventListener(event_name, handler);

	if (get) {
		render_effect(() => {
			// @ts-ignore
			element[property] = get();
		});
	} else {
		handler();
	}

	// @ts-ignore
	if (element === document.body || element === window || element === document) {
		teardown(() => {
			element.removeEventListener(event_name, handler);
		});
	}
}

/**
 * Uses `show()` and `close()` to update the dialog, so that it is opened and closed
 * the same way as when calling those methods directly
 * @param {HTMLDialogElement} dialog
 * @param {() => unknown} get
 * @param {(value: unknown) => void} set
 * @returns {void}
 */
export function bind_dialog_open(dialog, get, set = get) {
	// The last state that the binding and the dialog agreed on
	var open = dialog.open;

	/** @type {Effect} */
	var effect;

	var update = () => {
		if (open === dialog.open) return;
		open = dialog.open;

		// An outgoing dialog's queued events must not reach the binding, which may already
		// point at something else. If the dialog is kept after all, it gets the bound value again
		if ((effect.f & INERT) !== 0 || is_pending_removal(effect)) {
			set_signal_status(effect, DIRTY);
		} else {
			set(open);
		}
	};

	// browsers without the toggle event for dialogs still fire close
	listen(dialog, ['toggle', 'close'], update, false);

	var initial = true;

	// Like `<details bind:open>`, the bound value decides the initial state, also when hydrating
	effect = render_effect(() => {
		var value = !!get();

		// If the value is unchanged but the dialog isn't, its event has yet to fire
		if (value === open && !initial) return;

		if (value !== dialog.open) {
			if (!value) {
				dialog.close();
			} else if (initial) {
				// The first value is applied like SSR's `open` attribute. `show()` would run before the
				// dialog is in the document and fire a `toggle` event that hydration doesn't
				dialog.open = true;
			} else {
				dialog.show();
			}
		}

		initial = false;
		open = dialog.open;

		// `show()` does nothing if a `beforetoggle` listener cancels it
		if (value !== open) {
			untrack(() => set(open));
		}
	}, EFFECT_PRESERVED); // `INERT` is only set on effects that stay in the tree
}

/**
 * @param {HTMLElement} element
 * @param {(value: unknown) => void} set
 * @returns {void}
 */
export function bind_focused(element, set) {
	listen(element, ['focus', 'blur'], () => {
		set(is_focused(element));
	});
}
