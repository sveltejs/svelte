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

/** @type {Map<string, string[]>} */
var longhands_cache = new Map();

/**
 * Lists the properties that are written along with `name`, e.g. `background-size` with `background`
 * @param {string} name
 */
function get_longhands(name) {
	var longhands = longhands_cache.get(name);

	if (longhands === undefined) {
		var { style } = document.createElement('p');
		// `inherit` is valid for every property, and the browser expands shorthands for us
		style.setProperty(name, 'inherit');
		longhands_cache.set(name, (longhands = Array.from(style)));
	}

	return longhands;
}

/**
 * @param {HTMLElement} dom
 * @param {Array<Record<string, any>>} prev normal and `|important` directives
 * @param {Array<Record<string, any>>} next
 */
function update_styles(dom, prev, next) {
	/** @type {string[]} */
	var touched = [];

	// removals come first, as they can take parts of the remaining directives with them
	for (var removing of [true, false]) {
		for (var i = 0; i < next.length; i++) {
			for (var key in next[i]) {
				var value = next[i][key];
				if ((value == null || value === '') !== removing) continue;

				// reapply unchanged directives that a change to an overlapping one just overwrote
				if (
					prev[i]?.[key] !== value ||
					(!removing &&
						touched.length > 0 &&
						get_longhands(key).some((name) => touched.includes(name)))
				) {
					if (removing) {
						style_remove_property(dom, key);
					} else {
						style_set_property(dom, key, value, i === 1 ? 'important' : undefined);
					}
					touched.push(...get_longhands(key));
				}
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
	if (hydrating || prev !== value || (custom_renderers_flag && current_renderer !== null)) {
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
		update_styles(
			/** @type {HTMLElement} */ (dom),
			Array.isArray(prev_styles) ? prev_styles : [prev_styles ?? {}],
			Array.isArray(next_styles) ? next_styles : [next_styles]
		);
	}

	return next_styles;
}
