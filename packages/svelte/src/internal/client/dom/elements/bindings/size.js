import { DESTROYED, INERT } from '#client/constants';
import { invoke_error_boundary } from '../../../error-handling.js';
import * as e from '../../../errors.js';
import { schedule_size_effects, set_before_size_effects } from '../../../reactivity/batch.js';
import { teardown } from '../../../reactivity/effects.js';
import { active_effect, untrack } from '../../../runtime.js';

/**
 * We create one listener for all elements
 * @see {@link https://groups.google.com/a/chromium.org/g/blink-dev/c/z6ienONUb5A/m/F5-VcUZtBAAJ Explanation}
 */
class ResizeObserverSingleton {
	/** */
	#listeners = new WeakMap();

	/** @type {ResizeObserver | undefined} */
	#observer;

	/** @type {ResizeObserverOptions} */
	#options;

	/** @type {(() => never) | undefined} */
	#unsupported;

	/** @static */
	static entries = new WeakMap();

	/**
	 * @param {ResizeObserverOptions} options
	 * @param {() => never} [unsupported]
	 */
	constructor(options, unsupported) {
		this.#options = options;
		this.#unsupported = unsupported;
	}

	/**
	 * @param {Element} element
	 * @param {(entry: ResizeObserverEntry) => any} listener
	 */
	observe(element, listener) {
		var observer = this.#getObserver();
		try {
			observer.observe(element, this.#options);
		} catch (error) {
			if (this.#unsupported && error instanceof TypeError && element?.nodeType === 1) {
				this.#unsupported();
			}
			throw error;
		}

		var listeners = this.#listeners.get(element) || new Set();
		listeners.add(listener);
		this.#listeners.set(element, listeners);

		return () => {
			var listeners = this.#listeners.get(element);
			listeners.delete(listener);

			if (listeners.size === 0) {
				this.#listeners.delete(element);
				/** @type {ResizeObserver} */ (this.#observer).unobserve(element);
			}
		};
	}

	#getObserver() {
		return (
			this.#observer ??
			(this.#observer = new ResizeObserver(
				/** @param {any} entries */ (entries) => {
					for (var entry of entries) {
						ResizeObserverSingleton.entries.set(entry.target, entry);
						for (var listener of this.#listeners.get(entry.target) || []) {
							listener(entry);
						}
					}
				}
			))
		);
	}
}

var resize_observer_content_box = /* @__PURE__ */ new ResizeObserverSingleton({
	box: 'content-box'
});

var resize_observer_border_box = /* @__PURE__ */ new ResizeObserverSingleton({
	box: 'border-box'
});

var resize_observer_device_pixel_content_box = /* @__PURE__ */ new ResizeObserverSingleton(
	{ box: 'device-pixel-content-box' },
	e.bind_device_pixel_content_box_unsupported
);

/**
 * @param {Element} element
 * @param {'contentRect' | 'contentBoxSize' | 'borderBoxSize' | 'devicePixelContentBoxSize'} type
 * @param {(entry: keyof ResizeObserverEntry) => void} set
 */
export function bind_resize_observer(element, type, set) {
	var observer =
		type === 'contentRect' || type === 'contentBoxSize'
			? resize_observer_content_box
			: type === 'borderBoxSize'
				? resize_observer_border_box
				: resize_observer_device_pixel_content_box;

	var unsub = observer.observe(element, /** @param {any} entry */ (entry) => set(entry[type]));
	teardown(unsub);
}

/**
 * @typedef {{
 *   element: HTMLElement | null;
 *   type: 'clientWidth' | 'clientHeight' | 'offsetWidth' | 'offsetHeight';
 *   set: ((size: number) => void) | null;
 *   effect: import('#client').Effect | null;
 *   active: boolean;
 * }} PendingSizeRead
 */

/** @type {PendingSizeRead[]} */
var pending_size_reads = [];

var SIZE_DROP = -1;
var SIZE_READY = 0;
var SIZE_DEFER = 1;

/** @param {import('#client').Effect | null} eff */
function get_pending_status(eff) {
	if (eff === null) return SIZE_READY;
	if ((eff.f & DESTROYED) !== 0) return SIZE_DROP;
	if ((eff.f & INERT) !== 0) return SIZE_DEFER;
	for (var b = eff.b; b !== null; b = b.parent) {
		if (b.is_pending) return SIZE_DEFER;
	}
	return SIZE_READY;
}

function flush_pending_size_reads() {
	if (pending_size_reads.length === 0) {
		set_before_size_effects(null);
		return;
	}

	var queue = pending_size_reads;
	pending_size_reads = [];

	/** @type {PendingSizeRead[]} */
	var ready = [];
	/** @type {PendingSizeRead[]} */
	var deferred = [];

	var i;
	var entry;

	for (i = 0; i < queue.length; i++) {
		entry = queue[i];
		if (!entry.active || entry.element === null || entry.set === null) continue;
		var status = get_pending_status(entry.effect);
		if (status === SIZE_DROP) continue;
		if (status === SIZE_DEFER) {
			deferred.push(entry);
		} else {
			ready.push(entry);
		}
	}

	for (i = 0; i < deferred.length; i++) {
		pending_size_reads.push(deferred[i]);
	}

	if (pending_size_reads.length === 0) {
		set_before_size_effects(null);
	}

	if (ready.length === 0) return;

	// Read all element sizes before invoking setters to avoid interleaved layout reads and writes.
	/** @type {number[]} */
	var values = new Array(ready.length);
	for (i = 0; i < ready.length; i++) {
		var item = ready[i];
		values[i] = /** @type {HTMLElement} */ (item.element)[item.type];
	}

	var has_error = false;
	var first_error;

	for (i = 0; i < ready.length; i++) {
		entry = ready[i];
		if (!entry.active || entry.set === null) continue;
		var set = entry.set;
		var eff = entry.effect;
		var value = values[i];
		// The update could contain reads which should be ignored
		try {
			untrack(() => set(value));
		} catch (error) {
			try {
				invoke_error_boundary(error, eff);
			} catch (boundary_error) {
				if (!has_error) {
					has_error = true;
					first_error = boundary_error;
				}
			}
		}
	}

	if (has_error) {
		throw first_error;
	}
}

/**
 * @param {HTMLElement} element
 * @param {'clientWidth' | 'clientHeight' | 'offsetWidth' | 'offsetHeight'} type
 * @param {(size: number) => void} set
 */
export function bind_element_size(element, type, set) {
	var unsub = resize_observer_border_box.observe(element, () => set(element[type]));
	/** @type {PendingSizeRead} */
	var entry = { element, type, set, effect: active_effect, active: true };
	pending_size_reads.push(entry);
	schedule_size_effects(flush_pending_size_reads);

	teardown(() => {
		entry.active = false;
		entry.element = null;
		entry.set = null;
		entry.effect = null;
		unsub();
	});
}
