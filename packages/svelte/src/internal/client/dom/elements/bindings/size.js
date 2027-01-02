import * as e from '../../../errors.js';
import { effect_flush_count } from '../../../reactivity/batch.js';
import { effect, teardown } from '../../../reactivity/effects.js';
import { untrack } from '../../../runtime.js';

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
 *   element: HTMLElement;
 *   type: 'clientWidth' | 'clientHeight' | 'offsetWidth' | 'offsetHeight';
 *   size: number | null;
 *   flush: number;
 *   read: number;
 * }} InitialSize
 */

/**
 * The size bindings that have not reported their initial size yet
 * @type {Set<InitialSize>}
 */
var pending_sizes = new Set();

/** Incremented each time sizes are read ahead of their own effects */
var read_count = 0;

/**
 * Elements whose actions or attachments ran while sizes were pending, with the `read_count` at that time
 * @type {WeakMap<Element, number>}
 */
var invalidated = new WeakMap();

/** The `read_count` at the time of the last invalidation */
var last_invalidation = -1;

/**
 * An action or attachment can move an element elsewhere or open it as a dialog.
 * Sizes read earlier in that subtree may be stale, so `read_initial_size` measures them again.
 * @param {Element} element
 */
export function invalidate_initial_sizes(element) {
	if (pending_sizes.size > 0) {
		invalidated.set(element, (last_invalidation = read_count));
	}
}

/**
 * Whether an action or attachment ran on the element or an ancestor after its size was read ahead
 * @param {InitialSize} initial
 */
function is_stale(initial) {
	if (last_invalidation < initial.read) return false;

	/** @type {Node | null} */
	var node = initial.element;

	while (node !== null) {
		var count = invalidated.get(/** @type {Element} */ (node));
		if (count !== undefined && count >= initial.read) return true;

		node = node.parentNode ?? /** @type {ShadowRoot} */ (node).host ?? null;
	}

	return false;
}

/**
 * Reading a size after the DOM has been written to forces the browser to calculate layout again,
 * and the setters and effects that run between initial reads often write to it. So the first
 * initial read of a flush also reads every other pending element, while one layout calculation
 * covers them all. Each setter still runs in its own effect, in the usual order. If an element is
 * resized between this read and its setter, the `ResizeObserver` reports the new size afterwards,
 * unless an action or attachment could have done it, in which case the element is measured again
 * @param {InitialSize} initial
 */
function read_initial_size(initial) {
	// detached elements, such as those in offscreen branches, are only read by their own effect
	if (initial.flush !== effect_flush_count && initial.element.isConnected) {
		read_count++;

		for (var pending of pending_sizes) {
			if (pending.flush !== effect_flush_count && pending.element.isConnected) {
				var size = pending.element[pending.type];

				// A connected element may have no layout box yet (e.g. inside a closed dialog).
				// Remeasure it in its own effect without scanning the whole batch again.
				pending.size =
					pending !== initial && size === 0 && pending.element.getClientRects().length === 0
						? null
						: size;
				pending.flush = effect_flush_count;
				pending.read = read_count;
			}
		}
	}

	pending_sizes.delete(initial);

	return initial.flush === effect_flush_count && initial.size !== null && !is_stale(initial)
		? initial.size
		: initial.element[initial.type];
}

/**
 * @param {HTMLElement} element
 * @param {'clientWidth' | 'clientHeight' | 'offsetWidth' | 'offsetHeight'} type
 * @param {(size: number) => void} set
 */
export function bind_element_size(element, type, set) {
	var unsub = resize_observer_border_box.observe(element, () => set(element[type]));

	/** @type {InitialSize} */
	var initial = { element, type, size: null, flush: -1, read: -1 };
	pending_sizes.add(initial);

	effect(() => {
		// The update could contain reads which should be ignored
		untrack(() => set(read_initial_size(initial)));
	});

	// the effect may be destroyed without ever running
	teardown(() => {
		pending_sizes.delete(initial);
		unsub();
	});
}
