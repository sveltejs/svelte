import { effect, render_effect, teardown } from '../../../reactivity/effects.js';
import { listen, without_reactive_context } from './shared.js';

/**
 * The scroll positions that bindings last read from the window (on mount or on `scroll`)
 * @type {{ scrollX?: number, scrollY?: number }}
 */
var reported = {};

/**
 * @param {'x' | 'y'} type
 * @param {() => number} get
 * @param {(value: number) => void} set
 * @returns {void}
 */
export function bind_window_scroll(type, get, set = get) {
	var is_scrolling_x = type === 'x';
	/** @type {'scrollX' | 'scrollY'} */
	var property = is_scrolling_x ? 'scrollX' : 'scrollY';

	/**
	 * The scroll position that the bound value already reflects
	 * @type {number | undefined}
	 */
	var position;

	var target_handler = () =>
		without_reactive_context(() => {
			var next_position = window[property];

			// Ignore scrolls that the bound value already reflects, and those on the other axis
			if (next_position === position) return;
			position = reported[property] = next_position;

			scrolling = true;
			clearTimeout(timeout);
			timeout = setTimeout(clear, 100); // TODO use scrollend event if supported (or when supported everywhere?)

			set(position);
		});

	addEventListener('scroll', target_handler, {
		passive: true
	});

	var scrolling = false;

	/** @type {ReturnType<typeof setTimeout>} */
	var timeout;
	var clear = () => {
		scrolling = false;
	};
	var first = true;

	render_effect(() => {
		var latest_value = get();
		// Don't scroll to the initial value for accessibility reasons
		if (first) {
			first = false;
		} else if (latest_value != null && latest_value !== position) {
			position = undefined;

			// Don't interrupt a scroll that is reflected by the value (e.g. via another binding)
			if (!scrolling) {
				if (latest_value !== window[property]) {
					reported[property] = undefined;
					// Unlike `scrollTo`, this lets the user scroll during an animation in Firefox
					scrollBy({ [is_scrolling_x ? 'left' : 'top']: latest_value - window[property] });
				}

				// The browser may round the value to a device pixel. If the page is further off (because
				// the value is out of bounds, say), or if another binding got the value from a
				// `scroll` event, let that event reach this binding as well
				var next_position = window[property];
				if (
					next_position !== reported[property] &&
					Math.abs(next_position - latest_value) < Math.max(1, 1 / devicePixelRatio)
				) {
					position = next_position;
				}
			}
		}
	});

	// Browsers don't fire the scroll event for the initial scroll position when scroll style isn't set to smooth
	effect(target_handler);

	teardown(() => {
		removeEventListener('scroll', target_handler);
	});
}

/**
 * @param {'innerWidth' | 'innerHeight' | 'outerWidth' | 'outerHeight'} type
 * @param {(size: number) => void} set
 */
export function bind_window_size(type, set) {
	listen(window, ['resize'], () => without_reactive_context(() => set(window[type])));
}

/**
 * @param {string[]} events
 * @param {() => boolean} get
 * @param {(focused: boolean) => void} set
 * @param {boolean} [init]
 */
export function listen_to_window_focus(events, get, set, init = true) {
	/** @type {boolean | undefined} */
	var value;

	function update() {
		var focused = get();
		if (focused !== value) set((value = focused));
	}

	listen(
		window,
		events,
		(event) => {
			if (!event) return update();

			// After iframe.focus(), the window can regain focus before the iframe loses it.
			if (event.type === 'focusout' && !(event.target instanceof HTMLIFrameElement)) return;

			// Removing a focused iframe can fire `focusout` and synchronously restore
			// window focus (e.g. via a focus trap) while an effect is running.
			without_reactive_context(update);
		},
		init
	);

	// Focus can move directly between an iframe and another window without an
	// event in this window. Firefox can also fire blur before focus settles.
	/** @type {number | undefined} */
	var frame;

	function start() {
		if (frame === undefined && window.length) {
			frame = requestAnimationFrame(check);
		}
	}

	function check() {
		frame = undefined;
		start();
		update();
	}

	// Capture load for iframes added after the binding was initialized.
	start();
	document.addEventListener('load', start, true);
	listen(document, ['visibilitychange'], update, false);

	teardown(() => {
		document.removeEventListener('load', start, true);
		if (frame !== undefined) cancelAnimationFrame(frame);
	});

	return update;
}

/** @param {(focused: boolean) => void} set */
export function bind_window_focused(set) {
	listen_to_window_focus(
		['focus', 'blur', 'focusout'],
		() => document.hasFocus() && document.activeElement?.nodeName !== 'IFRAME',
		set
	);
}
