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

/** @param {AST.CSS.PseudoClassSelector} selector */
export function is_logical_pseudo(selector) {
	const name = selector.name.toLowerCase();
	return name === 'is' || name === 'where' || name === 'not';
}

/** @param {AST.CSS.RelativeSelector | undefined} relative */
export function is_sibling(relative) {
	const name = relative?.combinator?.name;
	return name === '+' || name === '~';
}

/** @param {AST.CSS.RelativeSelector} relative */
export function first_root_pseudo(relative) {
	return relative.selectors.find(
		(s) =>
			(s.type === 'PseudoClassSelector' && !relative.metadata.component?.wrapper.has(s)) ||
			s.type === 'PseudoElementSelector'
	);
}
