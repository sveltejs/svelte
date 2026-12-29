import { INERT } from '#client/constants';
import { effect, render_effect, teardown } from '../../../reactivity/effects.js';
import { increment, source } from '../../../reactivity/sources.js';
import { get } from '../../../runtime.js';
import { get_descriptor } from '../../../../shared/utils.js';
import { is_focused, listen, without_reactive_context } from './shared.js';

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
 * @param {Element} element
 * @param {'scrollTop' | 'scrollLeft'} property
 * @param {() => number | null | undefined} get_value
 * @param {(value: number) => void} set_value
 * @param {boolean} [is_hydrating] a claimed element is already in the document
 */
export function bind_element_scroll(
	element,
	property,
	get_value,
	set_value = get_value,
	is_hydrating = element.isConnected
) {
	// A form control called `scrollTop` or `scrollLeft` shadows the property of its form
	var offset = /** @type {{ get: () => number, set: (value: number) => void }} */ (
		get_descriptor(Element.prototype, property)
	);

	var scrolls = source(0);
	var missed = source(0);

	/** @type {number | undefined} */
	var position;
	/** @type {number | undefined} */
	var value;

	function update() {
		var next = offset.get.call(element);

		// Don't feed our own scroll events back into a spring or tween
		if (next === position) return;

		if ((sync.f & INERT) !== 0) {
			// Outgoing elements don't update the state. If they come back, `sync` only runs if
			// the state was written in the meantime, and has to apply it even if it's the same
			value = NaN;
			increment(missed);
			return;
		}

		set_value((value = position = next));
		increment(scrolls);
	}

	// Wait until the element and its contents are in the DOM
	var sync = effect(() => {
		var next = get_value();

		// Recheck even if the setter kept the same value, but ignore older async commits
		if (get(scrolls) !== scrolls.v) return;

		if (position === undefined) {
			if (next == null || (is_hydrating && offset.get.call(element) !== 0)) return;
			value = position = offset.get.call(element);
		}

		if (next == null || isNaN(next)) next = undefined;

		// Even writing an unchanged value can cancel a smooth scroll on the other axis
		if (next !== value) {
			value = next;

			if (next !== undefined) offset.set.call(element, next);
			position = offset.get.call(element);
		}
	});

	// Read the initial position once `sync` is subscribed, so that it applies what the setter stored.
	// Also catch up with a reversed outro, unless `sync` has just applied a newer value
	effect(() => {
		get(missed);
		without_reactive_context(update);
	});

	listen(element, ['scroll'], () => without_reactive_context(update), false);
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
 * @param {HTMLElement} element
 * @param {(value: unknown) => void} set
 * @returns {void}
 */
export function bind_focused(element, set) {
	listen(element, ['focus', 'blur'], () => {
		set(is_focused(element));
	});
}
