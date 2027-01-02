import { escape_html } from '../../escaping.js';
import { has_own_property, is_array } from './utils.js';

/**
 * `<div translate={false}>` should be rendered as `<div translate="no">` and _not_
 * `<div translate="false">`, which is equivalent to `<div translate="yes">`. There
 * may be other odd cases that need to be added to this list in future
 * @type {Record<string, Map<any, string>>}
 */
const replacements = {
	translate: new Map([
		[true, 'yes'],
		[false, 'no']
	])
};

/**
 * @template V
 * @param {string} name
 * @param {V} value
 * @param {boolean} [is_boolean]
 * @returns {string}
 */
export function attr(name, value, is_boolean = false) {
	// attribute hidden for values other than "until-found" behaves like a boolean attribute
	if (name === 'hidden' && value !== 'until-found') {
		is_boolean = true;
	}
	// `''` is a present boolean attribute, as it is in markup and on the client
	if (value == null || (is_boolean && !value && value !== '')) return '';
	const normalized =
		(has_own_property.call(replacements, name) && replacements[name].get(value)) || value;
	const assignment = is_boolean ? `=""` : `="${escape_html(normalized, true)}"`;
	return ` ${name}${assignment}`;
}

/**
 * Preserve Svelte's historical handling of falsy values at the top level.
 * TODO Svelte 6 revisit this, and likely turn all falsy values into the empty string
 * @param {any} value
 */
export function clsx(value) {
	return typeof value === 'object' ? merge_classes(value) : (value ?? '');
}

const whitespace = /[ \t\n\r\f\v\u00a0\ufeff]+/;

/**
 * Like clsx, but `false` can remove classes added earlier, even across nested arrays.
 * Index occurrences so each token is added and removed at most once, rather than
 * scanning the accumulated string for every removal (including repeated misses).
 * @param {any} value
 * @returns {string}
 */
function merge_classes(value) {
	/** @type {string[]} */
	var parts = [];
	/** @type {Map<string, number[]>} */
	var classes = new Map();

	/** @param {string} part */
	function append(part) {
		var index = parts.length;
		parts.push(part);

		if (!whitespace.test(part)) {
			var occurrences = classes.get(part);
			if (occurrences) occurrences.push(index);
			else classes.set(part, [index]);
		}
	}

	function pop() {
		parts.pop();
		while (parts[parts.length - 1] === '') parts.pop();
	}

	/** @param {any} value */
	function visit(value) {
		if (!value) return;

		if (typeof value === 'string' || typeof value === 'number') {
			if (parts.length) append(' ');
			// Keep separators as individual parts so removing a class consumes just
			// one adjacent separator, without copying the remaining class string.
			for (var part of ('' + value).match(
				/[^ \t\n\r\f\v\u00a0\ufeff]+|[ \t\n\r\f\v\u00a0\ufeff]/g
			) || []) {
				append(part);
			}
		} else if (is_array(value)) {
			for (var i = 0; i < value.length; i++) {
				visit(value[i]);
			}
		} else if (typeof value === 'object') {
			for (var key in value) {
				var enabled = value[key];
				if (enabled && key) {
					visit(key);
				} else if (enabled === false) {
					for (var name of key.split(whitespace)) {
						var occurrences = classes.get(name);
						if (!occurrences) continue;
						classes.delete(name);
						for (var index of occurrences) {
							if (index < parts.length - 2) {
								// A non-final class always has a separator immediately after it.
								parts[index] = parts[index + 1] = '';
							} else {
								// Pop the class and one separator, skipping deleted parts.
								// If the class is last, this takes the preceding separator.
								pop();
								pop();
							}
						}
					}
				}
			}
		}
	}

	visit(value);
	return parts.join('');
}

/**
 * @param {string} classname
 * @param {string} key
 */
function remove_class(classname, key) {
	var a = 0;

	while ((a = classname.indexOf(key, a)) >= 0) {
		var b = a + key.length;

		if (
			(a === 0 || whitespace.test(classname[a - 1])) &&
			(b === classname.length || whitespace.test(classname[b]))
		) {
			// Remove the following separator, or the preceding one for the last class.
			if (b === classname.length) return classname.substring(0, a - 1);
			classname = classname.substring(0, a) + classname.substring(b + 1);
		} else {
			a = b;
		}
	}

	return classname;
}

/**
 * @param {any} value
 * @param {string | null} [hash]
 * @param {Record<string, boolean>} [directives]
 * @returns {string | null}
 */
export function to_class(value, hash, directives) {
	var classname = value == null ? '' : '' + value;

	if (hash) {
		classname = classname ? classname + ' ' + hash : hash;
	}

	if (directives) {
		for (var key of Object.keys(directives)) {
			if (directives[key]) {
				classname = classname ? classname + ' ' + key : key;
			} else if (classname.length) {
				classname = remove_class(classname, key);
			}
		}
	}

	return classname === '' ? null : classname;
}

/**
 *
 * @param {Record<string,any>} styles
 * @param {boolean} important
 */
function append_styles(styles, important = false) {
	var separator = important ? ' !important;' : ';';
	var css = '';

	for (var key of Object.keys(styles)) {
		var value = styles[key];
		if (value != null && value !== '') {
			css += ' ' + key + ': ' + value + separator;
		}
	}

	return css;
}

/**
 * Convert a style attribute value (string | object | array | falsy) into a CSS
 * declaration string. Arrays are flattened, falsy entries are dropped, and object
 * keys are emitted verbatim (no camelCase ↔ kebab-case transform).
 * @param {any} value
 * @returns {string}
 */
function style_value_to_string(value) {
	if (value == null || value === false) return '';
	if (typeof value === 'string') return value;
	if (is_array(value)) {
		var array_result = '';
		for (var i = 0; i < value.length; i++) {
			// Strip trailing `;` so concatenating user-authored strings (which often end
			// with one) doesn't produce `;;` which can confuse strict CSS parsers.
			var part = style_value_to_string(value[i]).replace(/\s*;\s*$/, '');
			if (part) array_result += (array_result ? '; ' : '') + part;
		}
		return array_result;
	}
	if (typeof value === 'object') {
		var css = '';
		for (var key of Object.keys(value)) {
			var prop_value = value[key];
			if (prop_value != null && prop_value !== '' && prop_value !== false) {
				css += (css ? ' ' : '') + key + ': ' + prop_value + ';';
			}
		}
		return css;
	}
	return String(value);
}

/**
 * @param {string} name
 * @returns {string}
 */
function to_css_name(name) {
	if (name[0] !== '-' || name[1] !== '-') {
		return name.toLowerCase();
	}
	return name;
}

/**
 * @param {any} value
 * @param {Record<string, any> | [Record<string, any>, Record<string, any>]} [styles]
 * @returns {string | null}
 */
export function to_style(value, styles) {
	if (value != null && typeof value !== 'string') {
		value = style_value_to_string(value);
	}

	if (styles) {
		var new_style = '';

		/** @type {Record<string,any> | undefined} */
		var normal_styles;

		/** @type {Record<string,any> | undefined} */
		var important_styles;

		if (Array.isArray(styles)) {
			normal_styles = styles[0];
			important_styles = styles[1];
		} else {
			normal_styles = styles;
		}

		if (value) {
			value = String(value).trim();

			/** @type {boolean | '"' | "'"} */
			var in_str = false;
			var in_apo = 0;

			var reserved_names = [];

			if (normal_styles) {
				reserved_names.push(...Object.keys(normal_styles).map(to_css_name));
			}
			if (important_styles) {
				reserved_names.push(...Object.keys(important_styles).map(to_css_name));
			}

			var start_index = 0;
			var property = '';
			var name = null;

			const len = value.length;
			for (var i = 0; i <= len; i++) {
				var c = value[i];

				if (c === '\\') {
					if (i + 1 < len) i++;
				} else if (in_str) {
					if (in_str === c) {
						in_str = false;
					}
				} else if (c === '/' && value[i + 1] === '*') {
					// Omit comments from both the property name and the emitted declaration.
					var end = value.indexOf('*/', i + 2);
					if (end === -1) break;

					property += value.slice(start_index, i);
					i = end + 1;
					start_index = i + 1;
				} else if (c === '"' || c === "'") {
					in_str = c;
				} else if (c === '(') {
					in_apo++;
				} else if (c === ')') {
					in_apo--;
				} else if (in_apo === 0) {
					if (c === ':' && name === null) {
						name = to_css_name((property + value.slice(start_index, i)).trim());
					} else if (c === ';' || i === len) {
						if (name !== null && !reserved_names.includes(name)) {
							property += value.slice(start_index, i);
							new_style += ' ' + property.trim() + ';';
						}

						start_index = i + 1;
						property = '';
						name = null;
					}
				}
			}
		}

		if (normal_styles) {
			new_style += append_styles(normal_styles);
		}

		if (important_styles) {
			new_style += append_styles(important_styles, true);
		}

		new_style = new_style.trim();
		return new_style === '' ? null : new_style;
	}

	return value == null ? null : value;
}
