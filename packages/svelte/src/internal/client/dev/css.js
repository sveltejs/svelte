import { insert_after, remove_node, set_text_content } from '../dom/operations.js';

/** @typedef {{ hash: string, code: string }} Css */

// The compiler hoists one CSS object per module. Different modules can share a
// content-based hash, and each document or shadow root has its own styles.
/** @type {Map<Element, Set<Css>>} */
var all_styles = new Map();

/**
 * @param {Css} css
 * @param {NodeListOf<Element>} styles
 */
export function register_styles(css, styles) {
	// SSR emits one style per module. Prefer the module's own copies when
	// several styles have the same hash but different generated selectors.
	var matched = styles.length > 1 && Array.from(styles).some((s) => s.textContent === css.code);
	for (const style of styles) {
		var owners = all_styles.get(style);
		if (!owners) {
			owners = new Set();
			all_styles.set(style, owners);
		}
		if (!matched || style.textContent === css.code) owners.add(css);
	}
}

/**
 * @param {Css | string} css Older compilers pass just the hash
 * @param {Css} [next]
 */
export function cleanup_styles(css, next) {
	for (const [style, owners] of all_styles) {
		if (typeof css === 'string') {
			if (style.id !== css) continue;
		} else {
			// Unclaimed SSR copies can have different formatting or source maps.
			if (owners.size === 0 ? style.id !== css.hash : !owners.delete(css)) continue;

			if (owners.size > 0) {
				// A markup edit can change which selectors are used without changing
				// the hash. Split the shared style instead of overwriting other modules.
				if (next?.hash === css.hash) {
					var copy = /** @type {Element} */ (style.cloneNode(false));
					set_text_content(copy, next.code);
					insert_after(style, copy);
					all_styles.set(copy, new Set([next]));
				}
				continue;
			}

			if (next && next.hash !== css.hash) {
				// Don't create a duplicate if another module already provides the new CSS.
				var existing = style.parentNode?.querySelector('style#' + next.hash);
				if (!existing || all_styles.get(existing)?.has(next)) {
					style.id = next.hash;
				}
			}
		}

		if (next && next.hash === style.id) {
			// Update every copy in place to preserve the cascade across SSR roots.
			set_text_content(style, next.code);
			owners.add(next);
		} else {
			remove_node(style);
			all_styles.delete(style);
		}
	}
}
