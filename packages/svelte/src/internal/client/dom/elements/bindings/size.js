import * as e from '../../../errors.js';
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
 * @param {HTMLElement} element
 * @param {'clientWidth' | 'clientHeight' | 'offsetWidth' | 'offsetHeight'} type
 * @param {(size: number) => void} set
 */
export function bind_element_size(element, type, set) {
	/** @type {ResizeObserverSize | undefined} */
	var border_size;
	/** @type {number | undefined} */
	var size;
	var unsub = resize_observer_border_box.observe(element, (entry) => {
		border_size = entry.borderBoxSize[0];
		set((size = element[type]));
	});
	// Scrollbars can change the client size without changing the border box.
	// Leave border-box changes to the original observer, including its initial notification.
	var unsub_content =
		type === 'clientWidth' || type === 'clientHeight'
			? resize_observer_content_box.observe(element, (entry) => {
					var border = entry.borderBoxSize[0];
					if (
						border_size &&
						border.inlineSize === border_size.inlineSize &&
						border.blockSize === border_size.blockSize &&
						size !== element[type]
					) {
						set((size = element[type]));
					}
				})
			: null;

	effect(() => {
		// The update could contain reads which should be ignored
		untrack(() => set(element[type]));
		return () => {
			unsub();
			unsub_content?.();
		};
	});
}
