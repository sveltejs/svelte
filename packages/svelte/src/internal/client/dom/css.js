import { DEV } from 'esm-env';
import { register_style } from '../dev/css.js';
import { effect } from '../reactivity/effects.js';
import { create_element, append_child, set_text_content } from './operations.js';
import { active_effect } from '../runtime.js';

/**
 * @param {Node} anchor
 * @param {{ hash: string, code: string }} css
 */
export function append_styles(anchor, css) {
	// Use an effect to ensure `anchor` is in the DOM, otherwise getRootNode() will yield wrong results
	effect(() => {
		// Bit of a hack: branches.js/each.js use offscreen fragments with temporary text nodes that will
		// never be connected to the real dom. Therefore walk up to the branch that has created the component
		// whose styles we want to append, and check its node instead. It will be connected by the time we get here.
		anchor = active_effect?.parent?.nodes?.start ?? anchor;
		var root = anchor.getRootNode();

		var target = /** @type {ShadowRoot} */ (root).host
			? /** @type {ShadowRoot} */ (root)
			: (/** @type {Document} */ (root).head ?? /** @type {Document} */ (root.ownerDocument).head);

		// Always querying the DOM is roughly the same perf as additionally checking for presence in a map first assuming
		// that you'll get cache hits half of the time, so we just always query the dom for simplicity and code savings.
		var selector = 'style#' + css.hash;
		var style = target.querySelector(selector);

		if (!style) {
			style = create_element('style');
			style.id = css.hash;
			set_text_content(style, css.code);

			append_child(target, style);
		}

		if (DEV) {
			// refill styles emptied by hmr in place, appending them again would change which rules win
			if (style.textContent === '') {
				set_text_content(style, css.code);
			}

			// without styles rendered on the server, css edits would not show up until a reload
			for (const element of target.querySelectorAll(selector)) {
				register_style(css.hash, /** @type {HTMLStyleElement} */ (element));
			}
		}
	});
}
