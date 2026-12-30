import { is_promise } from '../../../../shared/utils.js';
import { effect, render_effect, teardown } from '../../../reactivity/effects.js';
import { queue_micro_task } from '../../task.js';
import { listen, without_reactive_context } from './shared.js';

/**
 * The last known scroll position. If the window is elsewhere, something other than a binding scrolled it
 * @type {{ scrollX?: number, scrollY?: number }}
 */
var last_known = {};
var bindings = 0;

// Several bindings can share the same state, and their listeners run one at a time.
var reports = { x: 0, y: 0 };

/** When something other than a binding last scrolled the window */
var scrolled_at = -Infinity;

/** Whether CSS decides how, or where, the window ends up scrolling */
function has_scroll_styles() {
	var { scrollBehavior, scrollSnapType } = getComputedStyle(document.documentElement);
	return scrollBehavior === 'smooth' || scrollSnapType !== 'none';
}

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
	var reporting = false;

	function clear_feedback() {
		reporting = false;
		reports[type]--;
	}

	/** @param {number} value */
	function report(value) {
		// A setter can turn the actual position into a page number. Don't scroll back to
		// the start of that page when the binding reads the result of its own setter.
		reporting = true;
		reports[type]++;
		try {
			var result = set((position = value));
		} finally {
			// An async setter can await tick(). Don't wait for an arbitrary promise to settle.
			if (is_promise(result)) {
				setTimeout(clear_feedback);
			} else {
				queueMicrotask(() => queue_micro_task(clear_feedback));
			}
		}
	}

	// Ignore changes to the value for a moment
	var pause = () => {
		scrolling = true;
		clearTimeout(timeout);
		timeout = setTimeout(clear, 100); // TODO use scrollend event if supported (or when supported everywhere?)
	};

	var target_handler = () =>
		without_reactive_context(() => {
			var next_position = window[property];

			if (window.scrollX !== last_known.scrollX || window.scrollY !== last_known.scrollY) {
				// This scroll wasn't caused by a binding
				last_known = { scrollX: window.scrollX, scrollY: window.scrollY };
				scrolled_at = performance.now();
			}

			if (has_scroll_styles()) {
				pause();
			} else if (next_position === position) {
				return;
			}

			if (scrolling || performance.now() - scrolled_at < 100) {
				set((position = next_position));
			} else {
				report(next_position);
			}
		});

	// A binding mounted inside an earlier scroll listener must not hide a pending scroll.
	if (bindings++ === 0) {
		last_known = { scrollX: window.scrollX, scrollY: window.scrollY };
	}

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
		if (reporting) {
			reporting = false;
			return;
		}

		// Don't scroll to the initial value for accessibility reasons
		if (first) {
			first = false;
		} else if (latest_value == null) {
			return;
		} else if (has_scroll_styles()) {
			if (scrolling) return;
			pause();

			if (is_scrolling_x) {
				scrollTo(latest_value, window.scrollY);
			} else {
				scrollTo(window.scrollX, latest_value);
			}
		} else if (latest_value !== position) {
			// Another binding can report the same clamped scroll before our listener runs.
			if (position === undefined && reports[type] > 0) {
				return;
			}

			// Don't interrupt a scroll that is reflected by the value (e.g. via another binding)
			if (scrolling || performance.now() - scrolled_at < 100) return;

			if (latest_value !== window[property]) {
				// Unlike `scrollTo`, this lets the user scroll during an animation in Firefox
				scrollBy({ [is_scrolling_x ? 'left' : 'top']: latest_value - window[property] });
				last_known[property] = window[property];
			}

			// Ignore the resulting `scroll` event if the browser only rounded the value to a device pixel.
			// If the page is further off, the value is out of bounds and has to be updated
			if (Math.abs(window[property] - latest_value) < Math.max(1, 1 / devicePixelRatio)) {
				position = window[property];
			} else if (position !== window[property]) {
				// Only expect a scroll event if the window actually moved.
				position = undefined;
			}
		}
	});

	// Browsers don't fire the scroll event for the initial scroll position when scroll style isn't set to smooth
	effect(() => {
		pause();
		without_reactive_context(() => report(window[property]));
	});

	teardown(() => {
		bindings--;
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
