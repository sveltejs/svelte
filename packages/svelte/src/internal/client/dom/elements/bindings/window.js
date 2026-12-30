import { effect, render_effect, teardown } from '../../../reactivity/effects.js';
import { listen, without_reactive_context } from './shared.js';

/**
 * Whether bindings are being updated from the window. Changes that follow from that
 * (a rounded value, say, or `scrollX` derived from `scrollY`) shouldn't cause another scroll
 */
var reporting = false;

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
	var side = is_scrolling_x ? 'left' : 'top';

	/**
	 * The scroll position that the bound value already reflects
	 * @type {number | undefined}
	 */
	var position;

	// Where the binding last scrolled to, and how far from there the window can be for a `scroll`
	// event to be part of that. If it gets further away, something else is scrolling the window
	var target = 0;
	var distance = -1;

	/** @type {ScrollBehavior} */
	var behavior = 'instant';
	var last_change = -Infinity;
	var settling = false;

	var target_handler = () =>
		without_reactive_context(() => {
			var next_position = window[property];

			// Ignore scrolls that the bound value already reflects, and those on the other axis
			if (next_position === position) return;

			var next_distance = Math.abs(next_position - target);

			// A smooth scroll that changes direction can move the wrong way at first
			if ((settling && behavior === 'smooth') || next_distance <= distance) {
				distance = next_distance;
			} else {
				// Something else is scrolling the window, so don't interrupt that
				distance = -1;
				settling = false;
				scrolling = true;
				clearTimeout(timeout);
				timeout = setTimeout(clear, 100); // TODO use scrollend event if supported (or when supported everywhere?)
			}

			// Reporting the start of a smooth scroll would end an animation of the value
			if (settling) return;

			position = next_position;
			reporting = true;

			try {
				set(position);
			} finally {
				queueMicrotask(() => (reporting = false)); // after the effects have run
			}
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
	var settle = () => {
		settling = false;
		// The last change interrupted a smooth scroll, so make sure that the window is in the right
		// place, unless something else has scrolled it since
		if (behavior === 'instant' && Math.abs(window[property] - target) <= distance) {
			scrollTo({ [side]: target, behavior });
			target = window[property];
			distance = 0;
		}
		target_handler();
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
			if (!scrolling && !reporting) {
				var offset = window[property];
				var now = performance.now();
				var is_successive = now - last_change < 100;
				last_change = now;

				// If a smooth scroll is in progress, the window may only be passing by
				if (latest_value !== offset || distance > 0) {
					var { scrollBehavior, scrollSnapType } = getComputedStyle(document.documentElement);

					// Respect `scroll-behavior: smooth`, except for changes in quick succession (e.g. an animation)
					behavior = scrollBehavior === 'smooth' && !is_successive ? 'smooth' : 'instant';

					if (behavior === 'smooth' || distance > 0 || scrollSnapType !== 'none') {
						// `scrollBy` would add to a smooth scroll in progress, and stop at snap points along the way
						scrollTo({ [side]: latest_value, behavior });
					} else {
						// Unlike `scrollTo`, this lets the user scroll during an animation in Firefox
						scrollBy({ [side]: latest_value - offset, behavior });
					}

					if (behavior === 'smooth') {
						settling = true;
						clearTimeout(timeout);
						timeout = setTimeout(settle, 100);
					}

					// Interrupting a smooth scroll can leave the window slightly off, until it has settled
					distance = behavior === 'smooth' ? Math.abs(latest_value - offset) : settling ? 100 : 0;
				}

				target = behavior === 'smooth' ? latest_value : window[property];

				// The browser may round the value to a device pixel. If the page is further off (because
				// the value is out of bounds, say), let the next `scroll` event update the value
				var next_position = window[property];
				if (Math.abs(next_position - latest_value) < Math.max(1, 1 / devicePixelRatio)) {
					position = next_position;
				}
			}
		}
	});

	// Browsers don't fire the scroll event for the initial scroll position when scroll style isn't set to smooth
	effect(target_handler);

	teardown(() => {
		removeEventListener('scroll', target_handler);
		clearTimeout(timeout);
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
