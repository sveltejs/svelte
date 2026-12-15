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

// A selector list may target both component roots and ordinary elements.
export const ROOTS = 1;
export const DESCENDANTS = 2;
export const OTHER = 4;

/** @param {AST.CSS.ComplexSelector[]} selectors */
export function scope_targets(selectors) {
	let targets = 0;
	for (const selector of selectors) {
		if (selector.metadata.used) targets |= selector.metadata.scope?.targets ?? OTHER;
	}
	return targets;
}
