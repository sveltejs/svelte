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
export const is_keyframes_node = (node) =>
	remove_css_prefix(node.name.toLowerCase()) === 'keyframes';

/**
 * At-rules whose block contains descriptors or declarations, rather than a list of rules
 */
const descriptor_at_rules = [
	'annotation',
	'character-variant',
	'counter-style',
	'font-face',
	'font-palette-values',
	'function',
	'historical-forms',
	'ornaments',
	'page',
	'position-try',
	'property',
	'styleset',
	'stylistic',
	'swash',
	'view-transition'
];

/** @param {string} name */
export const contains_descriptors = (name) => descriptor_at_rules.includes(name.toLowerCase());

/**
 * Whether a selector list is just `:global`, as in `:global {...}`. Such a rule is unwrapped
 *
 * @param {AST.CSS.SelectorList} prelude
 */
export function is_lone_global_block(prelude) {
	const selector = prelude.children[0];
	const first = selector.children[0].selectors[0];

	return (
		prelude.children.length === 1 &&
		selector.children.length === 1 &&
		selector.children[0].selectors.length === 1 &&
		first?.type === 'PseudoClassSelector' &&
		first.name === 'global' &&
		first.args === null
	);
}
