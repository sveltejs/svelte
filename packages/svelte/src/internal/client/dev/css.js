import { remove_node } from '../dom/operations.js';

/** @type {Map<string, Set<HTMLStyleElement | (() => void)>>} */
var all_styles = new Map();

/**
 * @param {string} hash
 * @param {HTMLStyleElement | (() => void)} style
 */
export function register_style(hash, style) {
	var styles = all_styles.get(hash);

	if (!styles) {
		styles = new Set();
		all_styles.set(hash, styles);
	}

	styles.add(style);
}

/**
 * @param {string} hash
 */
export function cleanup_styles(hash) {
	var styles = all_styles.get(hash);
	if (!styles) return;

	for (const style of styles) {
		if (typeof style === 'function') {
			style();
		} else {
			remove_node(style);
		}
	}

	all_styles.delete(hash);
}
