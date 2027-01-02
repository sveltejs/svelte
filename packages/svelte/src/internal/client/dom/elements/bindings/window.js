/** @import { Batch } from '../../../reactivity/batch.js' */
import { current_batch, view_batch } from '../../../reactivity/batch.js';
import { merge_target } from '../../../reactivity/async.js';
import { effect, render_effect, teardown } from '../../../reactivity/effects.js';
import { listen, without_reactive_context } from './shared.js';

/**
 * The last known scroll position. If the window is elsewhere, something other than a binding scrolled it
 * @type {{ scrollX?: number, scrollY?: number }}
 */
var last_known = {};

/** When something other than a binding last scrolled the window */
var scrolled_at = -Infinity;

/** The number of bindings on the page */
var count = 0;

/** @typedef {{ property: string, read: () => number | undefined, record: () => void }} ScrollBinding */

/**
 * Bindings that couldn't scroll the window to their value, until their setter is called with the actual position
 * @type {Set<ScrollBinding>}
 */
var outdated = new Set();

/** The property that a setter is being called with @type {string | null} */
var reporting = null;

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
	 * Batches in which a setter was called with the position of the window, and the resulting value
	 * @type {Map<Batch, number | undefined>}
	 */
	var reports = new Map();

	/** The last one of these that was caused by a scroll event, until we've seen its value @type {Batch | null} */
	var batch = null;

	/** The scroll position that the bound value already reflects, if any @type {number | undefined} */
	var position;

	/** @type {ScrollBinding} */
	var binding = {
		property,
		read: () => {
			try {
				return get();
			} catch {
				// A setter removed something that the getter needs
			}
		},
		record: () => {
			for (var key of reports.keys()) {
				if (!merge_target(key).linked) reports.delete(key);
			}

			if (current_batch !== null) reports.set(current_batch, binding.read());
		}
	};

	/** @param {boolean} has_styles */
	var report = (has_styles) => {
		outdated.delete(binding);

		// Other bindings can share the same state. They must not scroll to the resulting value
		var others = [...outdated]
			.filter((other) => other.property === property)
			.map((other) => ({ other, value: other.read() }));

		var previous = reporting;
		reporting = property;

		try {
			set((position = window[property]));
		} finally {
			reporting = previous;
		}

		if (has_styles) return;

		for (var { other, value } of others) {
			if (other.read() !== value) other.record();
		}

		binding.record();
	};

	var target_handler = () => {
		if (window.scrollX !== last_known.scrollX || window.scrollY !== last_known.scrollY) {
			// This scroll wasn't caused by a binding
			last_known = { scrollX: window.scrollX, scrollY: window.scrollY };
			scrolled_at = performance.now();
		}

		var has_styles = has_scroll_styles();

		if (window[property] === position && !has_styles) return;

		pause();
		without_reactive_context(() => report(has_styles));
		batch = current_batch;
	};

	if (count++ === 0) {
		last_known = { scrollX: window.scrollX, scrollY: window.scrollY };
	}

	addEventListener('scroll', target_handler, { passive: true });

	var scrolling = false;

	/** @type {ReturnType<typeof setTimeout>} */
	var timeout;
	var clear = () => {
		scrolling = false;
	};

	// Ignore changes to the value for a moment
	var pause = () => {
		scrolling = true;
		clearTimeout(timeout);
		timeout = setTimeout(clear, 100); // TODO use scrollend event if supported (or when supported everywhere?)
	};

	var first = true;

	render_effect(() => {
		var latest_value = get();

		// Don't scroll to the initial value for accessibility reasons
		if (first) {
			first = false;
			return;
		}

		// A setter can turn the position into e.g. a page number. Don't scroll to the start of that page.
		// Other changes can be in the same batch, if it was waiting for async work
		for (var [key, value] of reports) {
			if (value === latest_value && merge_target(key) === view_batch) {
				if (batch !== null && merge_target(batch) === view_batch) {
					batch = null;
					clear();
				}

				return;
			}
		}

		var has_styles = has_scroll_styles();

		if (latest_value === position && !has_styles) return;

		// The setter of another binding caused this change, and hasn't returned yet (e.g. because it uses `flushSync`)
		if (reporting === property && outdated.has(binding) && !has_styles) return;

		// Unless the window ends up at the new value, the next scroll event has to correct it
		position = undefined;
		outdated.delete(binding);

		if (scrolling || latest_value == null) return;

		if (has_styles) {
			pause();

			if (is_scrolling_x) {
				scrollTo(latest_value, window.scrollY);
			} else {
				scrollTo(window.scrollX, latest_value);
			}

			return;
		}

		// Don't interrupt a scroll that is reflected by the value (e.g. via another binding)
		if (performance.now() - scrolled_at < 100) return;

		var previous = window[property];

		if (latest_value !== previous) {
			// `scrollTo` treats NaN and Infinity as 0
			var target = isFinite(latest_value) ? latest_value : 0;

			// Unlike `scrollTo`, this lets the user scroll during an animation in Firefox
			scrollBy({ [is_scrolling_x ? 'left' : 'top']: target - previous });
			last_known[property] = window[property];
		}

		// The browser may have rounded the value to a device pixel. If an earlier position is still
		// on its way to the bound value (because of async work), the setter has to be called again
		if (
			Math.abs(window[property] - latest_value) < Math.max(1, 1 / devicePixelRatio) &&
			(batch === null || !merge_target(batch).linked)
		) {
			position = window[property];
		} else {
			outdated.add(binding);
		}
	});

	// Browsers don't fire the scroll event for the initial scroll position when scroll style isn't set to smooth
	effect(() => {
		pause();
		without_reactive_context(() => report(has_scroll_styles()));
	});

	teardown(() => {
		count -= 1;
		outdated.delete(binding);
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
