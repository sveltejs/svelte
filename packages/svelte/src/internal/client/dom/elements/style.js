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

/** @type {Map<string, { removes: string[], writes: string[], overlaps: string[] }>} */
var footprints = new Map();

/**
 * Lists what removing or writing a directive affects, and what affects that directive in turn.
 * For example `background` writes `background-size`, and `padding-inline` overlaps `padding-left`
 * @param {string} name
 */
function get_footprint(name) {
	var footprint = footprints.get(name);

	if (footprint === undefined) {
		footprints.set(name, (footprint = { removes: [], writes: [], overlaps: [] }));

		// nothing resets these, not even `all`
		if (/^(--|direction$|unicode-bidi$)/.test(name)) return footprint;

		var { style } = document.createElement('p');
		// `inherit` is valid for every property, and the browser expands shorthands for us (except `all`)
		style.setProperty(name, 'inherit');

		for (var longhand of Array.from(style)) {
			// `margin-left` and `margin-inline-start` both become `margin`, as they can be the same side
			var group = longhand
				.replace('inline-size', 'width')
				.replace('block-size', 'height')
				.replace(/\b(top|right|bottom|left|block|inline|start|end|inset|x|y)\b|-/g, '');
			var logical = /\b(block|inline|start|end)\b/.test(longhand);

			footprint.removes.push(longhand, '*');
			footprint.writes.push(longhand, '*', logical + ' ' + group);
			footprint.overlaps.push(longhand, name === 'all' ? '*' : 'all', !logical + ' ' + group);
		}
	}

	return footprint;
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
						get_footprint(key).overlaps.some((name) => touched.includes(name)))
				) {
					if (removing) {
						style_remove_property(dom, key);
						touched.push(...get_footprint(key).removes);
					} else if (key === 'all' && prev[i]?.all === value) {
						// only reset what was touched, so that e.g. a size set by the user survives
						for (var name of new Set(touched)) {
							style_set_property(dom, name, value, i === 1 ? 'important' : undefined);
							touched.push(...get_footprint(name).writes);
						}
					} else {
						style_set_property(dom, key, value, i === 1 ? 'important' : undefined);
						touched.push(...get_footprint(key).writes);
					}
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
