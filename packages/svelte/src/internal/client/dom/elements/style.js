import { to_style } from '../../../shared/attributes.js';
import { custom_renderers_flag } from '../../../flags/index.js';
import { current_renderer } from '../../custom-renderer/state.js';
import { STYLE_CACHE } from '../../constants.js';
import { hydrating } from '../hydration.js';
import {
	style_remove_property,
	style_set_property,
	get_attribute,
	remove_attribute,
	set_css_text
} from '../operations.js';

/**
 * @param {Element & ElementCSSInlineStyle} dom
 * @param {Record<string, any>} prev
 * @param {Record<string, any>} next
 * @param {string} [priority]
 */
function update_styles(dom, prev = {}, next, priority) {
	for (var key in next) {
		var value = next[key];

		if (prev[key] !== value) {
			if (next[key] == null) {
				style_remove_property(/** @type {HTMLElement} */ (dom), key);
			} else {
				style_set_property(/** @type {HTMLElement} */ (dom), key, value, priority);
			}
		}
	}
}

/**
 * @param {Element & ElementCSSInlineStyle} dom
 * @param {string | null} value
 * @param {Record<string, any> | [Record<string, any>, Record<string, any>]} [prev_styles]
 * @param {Record<string, any> | [Record<string, any>, Record<string, any>]} [next_styles]
 */
export function set_style(dom, value, prev_styles, next_styles) {
	var prev = /** @type {any} */ (dom)[STYLE_CACHE];

	// Custom renderers only deal in attributes, so rather than updating individual properties
	// (which would mean parsing and editing the `style` attribute), always set the whole thing
	if (
		hydrating ||
		prev !== value ||
		(value != null && typeof value === 'object') ||
		(custom_renderers_flag && current_renderer !== null)
	) {
		var next_style_attr = to_style(value, next_styles);

		if (!hydrating || next_style_attr !== get_attribute(dom, 'style')) {
			if (next_style_attr == null) {
				remove_attribute(dom, 'style');
			} else {
				set_css_text(/** @type {HTMLElement} */ (dom), next_style_attr);
			}
		}

		/** @type {any} */ (dom)[STYLE_CACHE] = value;
	} else if (next_styles) {
		if (Array.isArray(next_styles)) {
			update_styles(dom, prev_styles?.[0], next_styles[0]);
			update_styles(dom, prev_styles?.[1], next_styles[1], 'important');
		} else {
			update_styles(dom, prev_styles, next_styles);
		}
	}

	return next_styles;
}
