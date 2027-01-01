import { INERT } from '#client/constants';
import { render_effect, teardown } from '../../../reactivity/effects.js';
import { increment, source } from '../../../reactivity/sources.js';
import { get as get_signal, untrack } from '../../../runtime.js';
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

	if (property === 'naturalWidth' || property === 'naturalHeight') {
		var version = source(0);

		// An outro pauses this effect. If the outro reverses, read the latest dimensions.
		var effect = render_effect(() => {
			if (get_signal(version) > 0) untrack(handler);
		});

		listen(element, [event_name, 'error'], (event) => {
			// The initial read covers a replayed error, but onload can replace the binding target.
			// @ts-expect-error
			if (event?.type === 'error' && event === element.__e) return;

			if ((effect.f & INERT) !== 0) {
				increment(version);
			} else {
				handler();
			}
		});
		return;
	}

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
 * @param {HTMLElement} element
 * @param {(value: unknown) => void} set
 * @returns {void}
 */
export function bind_focused(element, set) {
	listen(element, ['focus', 'blur'], () => {
		set(is_focused(element));
	});
}
