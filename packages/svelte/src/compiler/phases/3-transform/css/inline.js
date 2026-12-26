/** @import { AST } from '#compiler' */
/** @import { ComponentAnalysis } from '../../types.js' */
import { remove_css_prefix } from '../../css.js';

// A hex escape consumes up to six digits and one optional whitespace character.
// https://www.w3.org/TR/css-syntax-3/#consume-escaped-code-point
const css_escape = /\\(?:([\da-f]{1,6})(?:\r\n|[ \t\n\r\f])?|(\r\n|[\r\n\f])|([\s\S]))/gi;

/** @param {string} value */
function unescape_css(value) {
	return value.replace(css_escape, (_, hex, newline, char) => {
		if (!hex) return newline ? '' : char;
		const code = parseInt(hex, 16);
		return !code || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)
			? '\uFFFD'
			: String.fromCodePoint(code);
	});
}

const animation = /^animation(?:-name)?$/;

/**
 * In the shorthand, a keyword can only be a name if its other property has
 * already been set, e.g. the second 'linear' in '1s linear linear'.
 * https://www.w3.org/TR/css-animations-1/#animation
 * @param {string} name
 */
function keyword_field(name) {
	if (/^(linear|ease|ease-in|ease-out|ease-in-out|step-start|step-end)$/i.test(name)) {
		return 'timing-function';
	}
	if (/^(normal|reverse|alternate|alternate-reverse)$/i.test(name)) return 'direction';
	if (/^(forwards|backwards|both|none)$/i.test(name)) return 'fill-mode';
	if (/^(running|paused)$/i.test(name)) return 'play-state';
	if (/^infinite$/i.test(name)) return 'iteration-count';
	if (/^auto$/i.test(name)) return 'duration';
	return null;
}

const number = /[+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?/iy;
const math_tokens = new RegExp(number.source + /([a-z]+)?|-?[a-z][\w-]*\(?|[()+*/,-]/.source, 'gi');
const preserves_units = /^(?:calc|min|max|clamp|round|mod|rem|abs|hypot)?\($/i;
const number_or_angle =
	/^(?:sign|a?sin|a?cos|a?tan|atan2|pow|sqrt|log|exp|(?:media-|container-)?progress)\($/i;

/** @param {string} value */
function function_field(value) {
	if (/^(steps|linear|cubic-bezier)\(/i.test(value)) return 'timing-function';

	// A valid calculation here resolves to either a number or a time. Track
	// the exponent of time through products and nested divisors. In sums and
	// comparisons every term has the same type, so only count the first.
	// https://www.w3.org/TR/css-values-4/#calc-type-checking
	const stack = [];
	let scale = 1; // 1 for multiplication, -1 for division, 0 for ignored terms
	let time = 0;
	let previous = '';

	for (const [token, unit] of value.matchAll(math_tokens)) {
		if (token.endsWith('(')) {
			const preserves_type = preserves_units.test(token);
			if (scale && !preserves_type && !number_or_angle.test(token)) return null;

			stack.push(scale);
			if (!preserves_type) scale = 0;
			else if (previous === '/') scale = -scale;
		} else if (token === ')') {
			scale = stack.pop() ?? 1;
		} else if (token === '+' || token === '-' || token === ',') {
			if (!previous.endsWith('(')) scale = 0;
		} else if (unit && /^m?s$/i.test(unit)) {
			time += previous === '/' ? -scale : scale;
		} else if (/^-?[a-z]/i.test(token)) {
			// Ignore optional keywords, e.g. round(up, ...) or clamp(none, ...).
			continue;
		}

		previous = token;
	}

	return time === 0 ? 'iteration-count' : 'duration';
}

/** @param {AST.Attribute | AST.StyleDirective} attribute */
export function get_inline_animation(attribute) {
	const value = attribute.value;
	if (!Array.isArray(value) || value.length !== 1 || value[0].type !== 'Text') return null;

	const text = value[0];
	if (attribute.type === 'StyleDirective') {
		const property = remove_css_prefix(attribute.name.toLowerCase());
		return animation.test(property) ? { text, property } : null;
	}

	return attribute.name.toLowerCase() === 'style' && /animation|\\/i.test(text.data)
		? { text, property: null }
		: null;
}

/**
 * Scope literal styles before the client and server choose how to emit them.
 * Keep the original text in the public AST and leave dynamic values alone.
 * @param {AST.RegularElement | AST.SvelteElement} node
 * @param {ComponentAnalysis['css']} css
 * @returns {AST.RegularElement['attributes']}
 */
export function get_element_attributes(node, css) {
	if (!css.keyframes.length || !node.attributes.length) return node.attributes;

	return node.attributes.map((attribute) => {
		if (attribute.type !== 'Attribute' && attribute.type !== 'StyleDirective') return attribute;
		const style = get_inline_animation(attribute);
		if (!style) return attribute;

		const { text, property } = style;
		const data = scope_keyframes(text.data, css, property);

		return data === text.data ? attribute : { ...attribute, value: [{ ...text, data }] };
	});
}

const comment = /\/\*[\s\S]*?\*\//g;
// A dimension requires a unit starting with an identifier. In '2-1s'
// the '-' instead starts a negative delay after an iteration count.
// https://www.w3.org/TR/css-syntax-3/#would-start-an-identifier
const ident_start = /--|-?(?:[a-z_\u0080-\uffff]|\\[^\r\n\f])/;
const ident_char = /[\w\u0080-\uffff-]/;
const identifier = new RegExp(
	`(?=${ident_start.source})(?:${ident_char.source}|${css_escape.source})+`,
	'iy'
);
const whitespace = /[ \t\r\n\f]/;

/**
 * Scan an animation value or a list of declarations in a style attribute.
 * Only top-level tokens can be animation names. In particular, preserve
 * comments, URLs, var() fallbacks and all other function arguments.
 * @param {string} source
 * @param {ComponentAnalysis['css']} css
 * @param {string | null} property
 */
function scope_keyframes(source, css, property) {
	const keyframes = new Set(
		css.keyframes.map((name) =>
			unescape_css(name[0] === '"' || name[0] === "'" ? name.slice(1, -1) : name)
		)
	);
	const seen = new Set();
	const blocks = [];
	let result = '';
	let offset = 0;
	let declaration = 0;
	let fn = -1;
	let i = 0;

	/**
	 * @param {number} start
	 * @param {number} end
	 * @param {boolean} quoted
	 */
	function scope_name(start, end, quoted) {
		if (blocks.length || !property || !animation.test(property)) return;
		const name = unescape_css(source.slice(start, end));

		if (!quoted && property === 'animation') {
			const field = keyword_field(name);
			if (field && !seen.has(field)) {
				seen.add(field);
				return;
			}
		}

		// The quoted string "none" names a keyframe. The keyword none disables it.
		if (!quoted && /^(none|initial|inherit|unset|revert|revert-layer)$/i.test(name)) return;

		if (keyframes.has(name)) {
			result += source.slice(offset, start) + css.hash + '-';
			offset = start;
		}
	}

	while (i < source.length) {
		const start = i;
		const c = source[i];

		if (c === '/' && source[i + 1] === '*') {
			const close = source.indexOf('*/', i + 2);
			if (close === -1) break;
			i = close + 2;
			continue;
		}

		if (c === '"' || c === "'") {
			while (++i < source.length && source[i] !== c) {
				if (source[i] === '\\') i++;
			}
			scope_name(start + 1, i, true);
			i++;
			continue;
		}

		// Numbers can follow names without whitespace (rainbow.5s). Consume
		// the unit too, so it can't be mistaken for another name.
		number.lastIndex = i;
		const match = number.exec(source);
		if (match) i = number.lastIndex;
		const unit = i;
		identifier.lastIndex = i;
		if (identifier.test(source)) i = identifier.lastIndex;

		if (match) {
			if (!blocks.length && property === 'animation') {
				if (unit === i) seen.add('iteration-count');
				else if (Number(match[0]) >= 0) seen.add('duration');
			}
			continue;
		}

		if (i > start) {
			if (source[i] !== '(') {
				scope_name(start, i, false);
				continue;
			}

			// In an unquoted URL even ']', ';' and '/*' are plain data.
			// https://www.w3.org/TR/css-syntax-3/#consume-a-url-token
			if (unescape_css(source.slice(start, i)).toLowerCase() === 'url') {
				let next = i + 1;
				while (whitespace.test(source[next])) next++;
				if (source[next] !== '"' && source[next] !== "'") {
					i = next;
					while (i < source.length && source[i] !== ')') {
						i += source[i] === '\\' ? 2 : 1;
					}
					i++;
					continue;
				}
			}

			if (!blocks.length && property === 'animation') fn = start;
			blocks.push(')');
		} else if (c === '(' || c === '[' || c === '{') {
			blocks.push(c === '(' ? ')' : c === '[' ? ']' : '}');
		} else if (blocks.length) {
			if (c === blocks[blocks.length - 1]) blocks.pop();
			if (!blocks.length && fn !== -1) {
				// Ignore operators and units inside comments before typing a calculation.
				const value = unescape_css(source.slice(fn, i + 1).replace(comment, ' '));
				// A substitution may supply a name, timing function or whole
				// list. In var(--x, ease) linear, linear is a name with the
				// fallback but a timing function when --x is a name.
				if (/^(?:(var|env|attr|if|inherit|first-valid|random-item)\(|--)/i.test(value)) {
					seen.clear();
				} else {
					const field = function_field(value);
					if (field) seen.add(field);
				}
				fn = -1;
			}
		} else if (property === null && c === ':') {
			const name = source.slice(declaration, i).replace(comment, ' ');
			property = remove_css_prefix(unescape_css(name.trim()).toLowerCase());
		} else if (c === '!') {
			property = ''; // don't scope the important flag
		} else if (c === ',' || c === ';') {
			seen.clear();
			if (c === ';') {
				property = null;
				declaration = i + 1;
			}
		}
		i++;
	}

	return result + source.slice(offset);
}
