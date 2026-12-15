/** @import { AST } from '#compiler' */
const regex_css_browser_prefix = /^-((webkit)|(moz)|(o)|(ms))-/;
export const regex_css_name_boundary = /^[\s,;}]$/;

/**
 * @param {string} name
 * @returns {string}
 */
export function remove_css_prefix(name) {
	return name.replace(regex_css_browser_prefix, '');
}

/** @param {AST.CSS.Atrule} node */
export const is_keyframes_node = (node) => remove_css_prefix(node.name) === 'keyframes';

/** @param {AST.CSS.RelativeSelector | undefined} relative */
export function is_sibling(relative) {
	const name = relative?.combinator?.name;
	return name === '+' || name === '~';
}

/**
 * @param {AST.CSS.SimpleSelector} selector
 * @returns {selector is AST.CSS.PseudoClassSelector & { args: AST.CSS.SelectorList }}
 */
export function is_alternative(selector) {
	return (
		selector.type === 'PseudoClassSelector' &&
		selector.args !== null &&
		(selector.name === 'is' || selector.name === 'where')
	);
}
