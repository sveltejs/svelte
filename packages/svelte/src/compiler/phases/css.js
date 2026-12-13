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

/**
 * A logical pseudo-class containing only prop tests applies to the wrapper,
 * unlike e.g. :not(:disabled), which applies to the rendered elements.
 * @param {AST.CSS.SimpleSelector} selector
 * @returns {boolean}
 */
export function is_component_prop(selector) {
	if (selector.type === 'PseudoClassSelector') {
		return (
			(selector.name === 'is' || selector.name === 'where' || selector.name === 'not') &&
			!!selector.args &&
			selector.args.children.every(
				(c) => c.children.length === 1 && c.children[0].selectors.every(is_component_prop)
			)
		);
	}
	return (
		selector.type === 'ClassSelector' ||
		selector.type === 'IdSelector' ||
		selector.type === 'AttributeSelector'
	);
}

/** @param {AST.CSS.RelativeSelector | undefined} relative */
export function is_sibling(relative) {
	const name = relative?.combinator?.name;
	return name === '+' || name === '~';
}
