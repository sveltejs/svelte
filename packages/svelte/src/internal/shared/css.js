/**
 * Evaluate a component prop selector without exposing the prop in the DOM.
 * Returns an empty marker attribute for a match, or null to remove it.
 * @param {any} value
 * @param {string | null} matcher
 * @param {string | null} expected
 * @param {boolean} insensitive
 * @returns {'' | null}
 */
export function css_match(value, matcher, expected, insensitive) {
	if (value == null) return null;
	if (matcher === null) return '';

	var actual = String(value);
	var text = /** @type {string} */ (expected).replace(
		/\\(?:([\da-f]{1,6})[\t\n\f\r ]?|\r\n|[\n\r\f]|(.))/gi,
		(_, hex, char) => {
			if (!hex) return char ?? '';
			var code = parseInt(hex, 16);
			return code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)
				? '\ufffd'
				: String.fromCodePoint(code);
		}
	);
	if (insensitive) {
		// CSS's `i` flag folds ASCII, not Unicode.
		actual = actual.replace(/[A-Z]/g, (c) => c.toLowerCase());
		text = text.replace(/[A-Z]/g, (c) => c.toLowerCase());
	}

	var matches = false;
	switch (matcher) {
		case '=':
			matches = actual === text;
			break;
		case '~=':
			matches =
				text !== '' && !/[\t\n\f\r ]/.test(text) && actual.split(/[\t\n\f\r ]+/).includes(text);
			break;
		case '|=':
			matches = actual === text || actual.startsWith(text + '-');
			break;
		case '^=':
			matches = text !== '' && actual.startsWith(text);
			break;
		case '$=':
			matches = text !== '' && actual.endsWith(text);
			break;
		case '*=':
			matches = text !== '' && actual.includes(text);
			break;
	}
	return matches ? '' : null;
}
