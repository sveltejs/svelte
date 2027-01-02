import { to_class } from '../../../shared/attributes.js';
import { custom_renderers_flag } from '../../../flags/index.js';
import { current_renderer } from '../../custom-renderer/state.js';
import { CLASS_CACHE } from '../../constants.js';
import { hydrating } from '../hydration.js';
import {
	class_list_toggle,
	get_attribute,
	remove_attribute,
	set_attribute
} from '../operations.js';

// classList separates tokens on ASCII whitespace only.
const whitespace = /[ \t\n\r\f]+/;

/**
 * @param {Element} dom
 * @param {boolean | number} is_html
 * @param {string | null} value
 * @param {string} [hash]
 * @param {Record<string, any>} [prev_classes]
 * @param {Record<string, any>} [next_classes]
 * @param {boolean} [spread_update]
 * @returns {Record<string, boolean> | undefined}
 */
export function set_class(dom, is_html, value, hash, prev_classes, next_classes, spread_update) {
	var prev = /** @type {any} */ (dom)[CLASS_CACHE];

	// Custom renderers only deal in attributes, so always set the whole thing.
	var custom = custom_renderers_flag && current_renderer !== null;

	if (hydrating || prev !== value || prev === undefined || custom) {
		var next_class_name = to_class(value, hash, next_classes);

		// A spread may not have supplied a class at all on the first render.
		if (!hydrating && !custom && (prev !== undefined || spread_update)) {
			var current = get_attribute(dom, 'class');
			var previous = to_class(prev, hash, prev_classes);

			// Keep classes added by other code, but don't cache them — that code
			// may remove them again before the next update.
			if (current && current !== previous) {
				var external = new Set(current.split(whitespace));
				for (var name of `${previous ?? ''} ${next_class_name ?? ''}`.split(whitespace)) {
					external.delete(name);
				}
				for (var directive in next_classes) external.delete(directive);

				for (var extra of external) {
					if (extra) next_class_name = next_class_name ? next_class_name + ' ' + extra : extra;
				}
			}
		}

		if (!hydrating || next_class_name !== get_attribute(dom, 'class')) {
			// Removing the attribute when the value is only an empty string causes
			// performance issues vs simply making the className an empty string. So
			// we should only remove the class if the value is nullish
			// and there no hash/directives :
			if (next_class_name == null) {
				remove_attribute(dom, 'class');
			} else if (is_html) {
				dom.className = next_class_name;
			} else {
				set_attribute(dom, 'class', next_class_name);
			}
		}

		/** @type {any} */ (dom)[CLASS_CACHE] = value;
	} else if (next_classes && prev_classes !== next_classes) {
		for (var key in next_classes) {
			var is_present = !!next_classes[key];

			if (prev_classes == null || is_present !== !!prev_classes[key]) {
				class_list_toggle(/** @type {HTMLElement} */ (dom), key, is_present);
			}
		}
	}

	return next_classes;
}
