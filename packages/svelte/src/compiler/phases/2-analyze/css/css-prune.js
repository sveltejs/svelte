/** @import * as Compiler from '#compiler' */
import * as e from '../../../errors.js';
import { scoped_component_styles } from '../../../state.js';
import { regex_valid_component_name } from '../../1-parse/state/element.js';
import { is_logical_pseudo, is_sibling } from '../../css.js';
import { walk } from 'zimmerframe';
import {
	get_parent_rules,
	get_possible_values,
	is_outer_global,
	is_unscoped_pseudo_class
} from './utils.js';
import { regex_ends_with_whitespace, regex_starts_with_whitespace } from '../../patterns.js';
import { get_attribute_chunks, is_text_attribute } from '../../../utils/ast.js';

/** @typedef {typeof NODE_PROBABLY_EXISTS | typeof NODE_DEFINITELY_EXISTS} NodeExistsValue */
/** @typedef {typeof FORWARD | typeof BACKWARD} Direction */

const NODE_PROBABLY_EXISTS = 0;
const NODE_DEFINITELY_EXISTS = 1;
const FORWARD = 0;
const BACKWARD = 1;

const whitelist_attribute_selector = new Map([
	['details', ['open']],
	['dialog', ['open']]
]);

/**
 * HTML attributes whose enumerated values are case-insensitive per the HTML spec.
 * CSS attribute selectors match these values case-insensitively in HTML documents.
 * @see {@link https://html.spec.whatwg.org/multipage/semantics-other.html#case-sensitivity-of-selectors HTML spec}
 */
const case_insensitive_attributes = new Set([
	'accept-charset',
	'autocapitalize',
	'autocomplete',
	'behavior',
	'charset',
	'crossorigin',
	'decoding',
	'dir',
	'direction',
	'draggable',
	'enctype',
	'enterkeyhint',
	'fetchpriority',
	'formenctype',
	'formmethod',
	'formtarget',
	'hidden',
	'http-equiv',
	'inputmode',
	'kind',
	'loading',
	'method',
	'preload',
	'referrerpolicy',
	'rel',
	'rev',
	'role',
	'rules',
	'scope',
	'shape',
	'spellcheck',
	'target',
	'translate',
	'type',
	'valign',
	'wrap'
]);

/** @type {Compiler.AST.CSS.Combinator} */
const descendant_combinator = {
	type: 'Combinator',
	name: ' ',
	start: -1,
	end: -1
};

/** @type {Compiler.AST.CSS.RelativeSelector} */
const nesting_selector = {
	type: 'RelativeSelector',
	start: -1,
	end: -1,
	combinator: null,
	selectors: [
		{
			type: 'NestingSelector',
			name: '&',
			start: -1,
			end: -1
		}
	],
	metadata: {
		is_global: false,
		is_global_like: false,
		scoped: false
	}
};

/** @type {Compiler.AST.CSS.RelativeSelector} */
const any_selector = {
	type: 'RelativeSelector',
	start: -1,
	end: -1,
	combinator: null,
	selectors: [
		{
			type: 'TypeSelector',
			name: '*',
			start: -1,
			end: -1
		}
	],
	metadata: {
		is_global: false,
		is_global_like: false,
		scoped: false
	}
};

/**
 * @param {Compiler.AST.RegularElement | Compiler.AST.SvelteElement | Compiler.AST.RenderTag | Compiler.AST.Component | Compiler.AST.SvelteComponent | Compiler.AST.SvelteSelf} node
 */
function is_inside_svelte_head(node) {
	return node.metadata.path.some((ancestor) => ancestor.type === 'SvelteHead');
}

/**
 *
 * @param {Compiler.AST.CSS.StyleSheet} stylesheet
 * @param {Iterable<Compiler.AST.RegularElement | Compiler.AST.SvelteElement>} elements
 * @param {Compiler.AST.Component[]} components
 */
export function prune(stylesheet, elements, components) {
	/** @type {Map<string, Compiler.AST.Component[]>} */
	const by_name = new Map();
	for (const component of components) {
		if (is_inside_svelte_head(component)) continue;
		let group = by_name.get(component.name);
		if (!group) by_name.set(component.name, (group = []));
		group.push(component);
	}

	// Publish only selector match results, never component prop values.
	/** @type {Map<Compiler.AST.CSS.SimpleSelector, string>} */
	const aliases = new Map();

	/**
	 * @param {Compiler.AST.CSS.RelativeSelector} relative
	 * @param {string} name
	 */
	function prepare_component(relative, name) {
		/** @type {Map<Compiler.AST.CSS.SimpleSelector, string>} */
		const props = new Map();
		/** @type {Compiler.AST.CSS.PseudoClassSelector[]} */
		const has = [];

		// A logical pseudo must test a single DOM node. Never silently turn a
		// prop test into a class/attribute test on the rendered element.
		/**
		 * @param {Compiler.AST.CSS.SimpleSelector} selector
		 * @returns {boolean} Whether this selector applies to the wrapper
		 */
		function collect(selector) {
			if (selector.type === 'PseudoClassSelector') {
				const name = selector.name.toLowerCase();
				if (name === 'has' && selector.args) {
					has.push(selector);
					return true;
				}
				if (is_logical_pseudo(selector) && selector.args) {
					let on_wrapper = false;
					let on_element = false;
					for (const c of selector.args.children) {
						if (c.children.length !== 1) on_element = true;
						const subject = c.children[c.children.length - 1];
						for (const s of subject.selectors) {
							if (collect(s)) on_wrapper = true;
							else on_element = true;
						}
					}
					if (on_wrapper && on_element) e.css_component_mixed_selector(selector, selector.name);
					return on_wrapper;
				}
				if (/^(?:first|last|only|nth|nth-last)-of-type$/.test(name)) {
					e.css_component_invalid_pseudo_class(selector, selector.name);
				}
				if (name === 'nth-child' || name === 'nth-last-child') {
					// Reject the optional `of <selector-list>` until we can translate its selectors.
					const args = selector.args?.children;
					if (
						args &&
						(args.length !== 1 ||
							args[0].children.length !== 1 ||
							args[0].children[0].selectors.length !== 1)
					) {
						e.css_component_invalid_pseudo_class(selector, `${selector.name}(... of ...)`);
					}
					return true;
				}
				return name === 'first-child' || name === 'last-child' || name === 'only-child';
			}
			if (
				selector.type !== 'ClassSelector' &&
				selector.type !== 'IdSelector' &&
				selector.type !== 'AttributeSelector'
			)
				return false;
			let alias = aliases.get(selector);
			if (!alias) aliases.set(selector, (alias = `data-svelte-${aliases.size}`));
			props.set(selector, alias);
			return true;
		}
		for (const selector of relative.selectors) {
			if (collect(selector)) continue;
			if (selector.type === 'PseudoClassSelector' || selector.type === 'PseudoElementSelector') {
				const text = stylesheet.content.styles.slice(
					selector.start - stylesheet.content.start,
					selector.end - stylesheet.content.start
				);
				e.css_component_root_selector(
					selector,
					text,
					relative.selectors[0].type === 'NestingSelector' ? '&' : name.replaceAll('.', '\\.')
				);
			}
		}
		relative.metadata.component = { name, props, has, instances: new Set() };
		return has;
	}

	// Resolve component names before matching, including selectors inside
	// :has(), :is() and :where() which are matched recursively below.
	if (by_name.size) {
		walk(/** @type {Compiler.AST.CSS.Node} */ (stylesheet), null, {
			Rule(node, context) {
				if (!node.metadata.is_global_block) context.next();
			},
			RelativeSelector(relative, context) {
				if (relative.metadata.is_global || relative.metadata.is_global_like) return;
				const type = relative.selectors[0];
				if (type.type === 'TypeSelector' && type.namespace === undefined) {
					const name = type.name.replaceAll('\\.', '.');
					if (by_name.has(name)) {
						// :has() describes descendants, unlike prop and position tests.
						for (const pseudo of prepare_component(relative, name)) context.visit(pseudo);
						return;
					}
				}
				context.next();
			},
			PseudoClassSelector(node, context) {
				if (is_logical_pseudo(node) || node.name.toLowerCase() === 'has') context.next();
			}
		});
	}

	/**
	 * @param {Compiler.AST.CSS.SelectorList} args
	 * @param {Set<Compiler.AST.Component>} parents
	 */
	function match_alternatives(args, parents) {
		let matched = false;
		for (const arg of args.children) {
			arg.metadata.used = match_descendants(arg.children, parents);
			matched ||= arg.metadata.used;
		}
		return matched;
	}

	// Beyond a component boundary, DOM selectors are unscoped, but component
	// names still refer to calls in this template (including passed snippets).
	/**
	 * @param {Compiler.AST.CSS.RelativeSelector[]} relatives
	 * @param {Set<Compiler.AST.Component>} parents
	 * @returns {boolean}
	 */
	function match_descendants(relatives, parents) {
		const outer = parents;
		for (const relative of relatives) {
			const component = relative.metadata.component;
			const type = relative.selectors[0];
			if (!component) {
				for (const s of relative.selectors) {
					if (
						s.type !== 'PseudoClassSelector' ||
						!s.args ||
						(s.name !== 'is' && s.name !== 'where')
					)
						continue;
					if (!match_alternatives(s.args, parents)) return false;
				}
				// A component name is never a request to style another file's imports.
				if (
					type.type === 'TypeSelector' &&
					type.namespace === undefined &&
					!relative.metadata.is_global &&
					regex_valid_component_name.test(type.name.replaceAll('\\.', '.'))
				)
					return false;
				continue;
			}
			if (type.type === 'NestingSelector') continue;
			if (relative === relatives[0] && is_sibling(relative)) {
				// :has(+ Item) and :has(~ Item) look outside the wrapper.
				for (const parent of parents) {
					const siblings = get_possible_element_siblings(
						parent,
						FORWARD,
						relative.combinator?.name === '+'
					);
					for (const sibling of siblings.keys()) {
						if (
							sibling.type === 'Component' &&
							sibling.name === component.name &&
							relative.selectors.every((s) => matches_component_prop(s, sibling))
						) {
							register_component(relative, sibling);
						}
					}
				}
			} else {
				if (is_sibling(relative)) parents = outer;
				for (const instance of by_name.get(component.name) ?? []) {
					if (
						relative.selectors.every((s) => matches_component_prop(s, instance)) &&
						inside_component(instance, parents)
					) {
						register_component(relative, instance);
					}
				}
			}
			if (!component.instances.size) return false;
			parents = component.instances;
		}
		return true;
	}

	walk(
		/** @type {Compiler.AST.CSS.Node} */ (stylesheet),
		{ parents: /** @type {Set<Compiler.AST.Component> | null} */ (null) },
		{
			Rule(node, context) {
				context.visit(node.prelude);
				if (node.metadata.is_global_block) return;
				if (!by_name.size) {
					context.visit(node.block);
					return;
				}
				for (const selector of node.prelude.children) {
					if (!selector.metadata.used) continue;
					for (const relative of selector.children) {
						const component = relative.metadata.component;
						if (!component?.instances.size) continue;
						for (const pseudo of component.has) {
							// A failed :has() under :not() or :is() doesn't rule out the whole selector.
							if (
								pseudo.args &&
								!match_alternatives(pseudo.args, component.instances) &&
								relative.selectors.includes(pseudo)
							) {
								selector.metadata.used = false;
							}
						}
					}
				}
				if (!node.block.children.some((child) => child.type !== 'Declaration')) {
					context.visit(node.block);
					return;
				}
				/** @type {Set<Compiler.AST.Component>} */
				const parents = new Set();
				for (const c of node.prelude.children) {
					if (!c.metadata.used) continue;
					const i = c.children.findLastIndex((s) => s.metadata.component?.instances.size);
					if (i !== -1 && is_sibling(c.children[i + 1])) continue;
					const instances = c.children[i]?.metadata.component?.instances ?? context.state.parents;
					if (instances) for (const instance of instances) parents.add(instance);
				}
				context.visit(node.block, { parents: parents.size ? parents : null });
			},
			ComplexSelector(node, context) {
				if (context.state.parents) {
					const relative = node.children[0];
					const parent = node.metadata.rule?.metadata.parent_rule;
					if (relative.selectors[0].type === 'NestingSelector' && parent) {
						for (const outer of parent.prelude.children) {
							const last = outer.children[outer.children.length - 1];
							const component = last.metadata.component;
							if (!component?.instances.size) continue;
							if (!relative.metadata.component) prepare_component(relative, component.name);
							for (const instance of component.instances) register_component(relative, instance);
						}
					}
					if (
						relative.selectors[0].type !== 'NestingSelector' ||
						!relative.metadata.component ||
						!is_sibling(node.children[1])
					) {
						mark_used(node);
						node.metadata.used = match_descendants(node.children, context.state.parents);
						return;
					}
				}
				const selectors = get_relative_selectors(node);
				const rule = /** @type {Compiler.AST.CSS.Rule} */ (node.metadata.rule);
				const last = selectors.at(-1);
				const component = last?.metadata.component;
				if (
					component ||
					last?.selectors.some(
						(s) => s.type === 'PseudoClassSelector' && (s.name === 'is' || s.name === 'where')
					)
				) {
					for (const instance of component ? (by_name.get(component.name) ?? []) : components) {
						if (apply_selector(selectors, rule, instance, BACKWARD)) node.metadata.used = true;
					}
					if (node.metadata.used && last.start < node.children[node.children.length - 1].start) {
						const tail = node.children.filter((s) => s.start > last.start);
						for (const relative of tail) mark_used(relative);
						if (component) node.metadata.used = match_descendants(tail, component.instances);
					}
					if (component) return;
				}

				// Global and ICSS export rules do not depend on an element in this component
				if (every_is_global(selectors, 0, selectors.length, rule)) {
					node.metadata.used = true;
				}

				for (const element of elements) {
					if (
						// Elements rendered through <svelte:head> are not style-scopable.
						// Prevent css hash injection (class="s-...") on tags like <meta>, <link>, <script>.
						!is_inside_svelte_head(element) &&
						apply_selector(selectors, rule, element, BACKWARD)
					) {
						node.metadata.used = true;
					}
				}

				// note: we don't call context.next() here, we only recurse into
				// selectors that don't belong to rules (i.e. inside `:is(...)` etc)
				// when we encounter them below
			}
		}
	);

	// A matching prefix isn't enough: `List Missing` shouldn't change the DOM
	// for List. Only emit markers for selectors that survive pruning.
	if (by_name.size) {
		walk(/** @type {Compiler.AST.CSS.Node} */ (stylesheet), null, {
			Rule(node, context) {
				if (
					node.block.children.some(
						(child) => child.type !== 'Rule' || child.prelude.children.some((c) => c.metadata.used)
					)
				)
					context.next();
			},
			ComplexSelector(node, context) {
				if (node.metadata.used) context.next();
			},
			RelativeSelector(node, context) {
				const component = node.metadata.component;
				if (component) {
					for (const instance of component.instances) {
						const attributes = (instance.metadata.css_props ??= new Map());
						for (const [key, alias] of component.props) attributes.set(key, alias);
					}
				}
				context.next();
			}
		});
	}
}

/**
 * @param {Compiler.AST.Component | Compiler.AST.RenderTag | Compiler.AST.SvelteComponent | Compiler.AST.SvelteSelf} node
 * @param {Set<Compiler.AST.Component>} parents
 * @param {Set<Compiler.AST.SnippetBlock>} seen
 * @returns {boolean}
 */
function inside_component(node, parents, seen = new Set()) {
	for (let i = node.metadata.path.length - 1; i >= 0; i--) {
		const ancestor = node.metadata.path[i];
		if (ancestor.type === 'Component' && parents.has(ancestor)) return true;
		if (ancestor.type === 'SnippetBlock') {
			if (seen.has(ancestor)) return false;
			seen.add(ancestor);
			for (const site of ancestor.metadata.sites) {
				if (site.type === 'Component' && parents.has(site)) return true;
				if (inside_component(site, parents, seen)) return true;
			}
			return false;
		}
	}
	return false;
}

/** @param {Compiler.AST.CSS.Node} node */
function mark_used(node) {
	walk(node, null, {
		ComplexSelector(selector, context) {
			selector.metadata.used = true;
			context.next();
		}
	});
}

/**
 * @param {Compiler.AST.CSS.RelativeSelector} relative
 * @param {Compiler.AST.Component} instance
 */
function register_component(relative, instance) {
	const component = relative.metadata.component;
	if (!component) return;
	if (component.instances.size === 0) mark_used(relative);
	component.instances.add(instance);
}

/**
 * @param {Compiler.AST.CSS.SimpleSelector} selector
 * @param {Compiler.AST.Component} component
 */
function matches_component_prop(selector, component) {
	switch (selector.type) {
		case 'ClassSelector':
			return attribute_matches(
				component,
				'class',
				selector.name.replace(regex_backslash_and_following_character, '$1'),
				'~=',
				false
			);
		case 'IdSelector':
			return attribute_matches(
				component,
				'id',
				selector.name.replace(regex_backslash_and_following_character, '$1'),
				'=',
				false
			);
		case 'AttributeSelector':
			return attribute_matches(
				component,
				selector.name,
				selector.value && unquote(selector.value),
				selector.matcher,
				selector.flags?.includes('i') ?? false
			);
		default:
			return true;
	}
}

/**
 * @param {Compiler.AST.CSS.RelativeSelector} relative
 * @returns {boolean}
 */
function contains_component(relative) {
	return (
		!!relative.metadata.component ||
		relative.selectors.some(
			(s) =>
				s.type === 'PseudoClassSelector' &&
				(s.name === 'is' || s.name === 'where') &&
				s.args?.children.some((c) => contains_component(c.children[c.children.length - 1]))
		)
	);
}

/**
 * Retrieves the relative selectors (minus the trailing globals) from a complex selector.
 * Also searches them for any existing `&` selectors and adds one if none are found.
 * This ensures we traverse up to the parent rule when the inner selectors match and we're
 * trying to see if the parent rule also matches.
 * @param {Compiler.AST.CSS.ComplexSelector} node
 */
function get_relative_selectors(node) {
	const selectors = truncate(node);
	// Siblings remain in our template. Only a child/descendant combinator
	// crosses the boundary into DOM we cannot inspect.
	for (let i = 1; i < selectors.length; i++) {
		if (contains_component(selectors[i - 1]) && !is_sibling(selectors[i])) {
			selectors.length = i;
			break;
		}
	}

	if (node.metadata.rule?.metadata.parent_rule && selectors.length > 0) {
		let has_explicit_nesting_selector = false;

		// nesting could be inside pseudo classes like :is, :has or :where
		for (let selector of selectors) {
			walk(selector, null, {
				// @ts-ignore
				NestingSelector() {
					has_explicit_nesting_selector = true;
				}
			});

			// if we found one we can break from the others
			if (has_explicit_nesting_selector) break;
		}

		if (!has_explicit_nesting_selector) {
			if (selectors[0].combinator === null) {
				selectors[0] = {
					...selectors[0],
					combinator: descendant_combinator
				};
			}

			selectors.unshift(nesting_selector);
		}
	}

	return selectors;
}

/**
 * Discard trailing `:global(...)` selectors, these are unused for scoping purposes
 * @param {Compiler.AST.CSS.ComplexSelector} node
 */
function truncate(node) {
	const i = node.children.findLastIndex(({ metadata, selectors }) => {
		const first = selectors[0];
		return (
			// not after a :global selector
			!metadata.is_global_like &&
			!(first.type === 'PseudoClassSelector' && first.name === 'global' && first.args === null) &&
			// not a :global(...) without a :has/is/where(...) modifier that is scoped
			!metadata.is_global
		);
	});

	return node.children.slice(0, i + 1).map((child) => {
		// In case of `:root.y:has(...)`, `y` is unscoped, but everything in `:has(...)` should be scoped (if not global).
		// To properly accomplish that, we gotta filter out all selector types except `:has`.
		const root = child.selectors.find((s) => s.type === 'PseudoClassSelector' && s.name === 'root');
		if (!root || child.metadata.is_global_like) return child;

		return {
			...child,
			selectors: child.selectors.filter((s) => s.type === 'PseudoClassSelector' && s.name === 'has')
		};
	});
}

/**
 * @param {Compiler.AST.CSS.RelativeSelector[]} relative_selectors
 * @param {Compiler.AST.CSS.Rule} rule
 * @param {Compiler.AST.RegularElement | Compiler.AST.SvelteElement | Compiler.AST.Component} element
 * @param {Direction} direction
 * @param {number} [from]
 * @param {number} [to]
 * @returns {boolean}
 */
function apply_selector(
	relative_selectors,
	rule,
	element,
	direction,
	from = 0,
	to = relative_selectors.length
) {
	if (from >= to) return false;

	const selector_index = direction === FORWARD ? from : to - 1;
	const relative_selector = relative_selectors[selector_index];
	const rest_from = direction === FORWARD ? from + 1 : from;
	const rest_to = direction === FORWARD ? to : to - 1;

	const matches =
		element.type === 'Component'
			? matches_component(relative_selector, rule, element)
			: !relative_selector.metadata.component &&
				relative_selector_might_apply_to_node(relative_selector, rule, element, direction);

	if (
		!matches ||
		!apply_combinator(
			relative_selector,
			relative_selectors,
			rest_from,
			rest_to,
			rule,
			element,
			direction
		)
	) {
		return false;
	}

	if (element.type === 'Component') {
		register_component(relative_selector, element);
	} else {
		if (!is_outer_global(relative_selector)) relative_selector.metadata.scoped = true;
		element.metadata.scoped = true;
	}
	return true;
}

/**
 * @param {Compiler.AST.CSS.RelativeSelector} relative
 * @param {Compiler.AST.CSS.Rule} rule
 * @param {Compiler.AST.Component} element
 */
function matches_component(relative, rule, element) {
	const component = relative.metadata.component;
	if (component) {
		const matches =
			relative.selectors[0].type === 'NestingSelector'
				? component.instances.has(element)
				: component.name === element.name;
		return matches && relative.selectors.every((s) => matches_component_prop(s, element));
	}

	// An alternative in :is() or :where() may itself be a component.
	let matched = false;
	for (const s of relative.selectors) {
		if (s.type !== 'PseudoClassSelector' && s.type !== 'PseudoElementSelector') return false;
		if (s.type !== 'PseudoClassSelector' || !s.args || (s.name !== 'is' && s.name !== 'where'))
			continue;
		matched = false;
		for (const c of s.args.children) {
			if (apply_selector(truncate(c), rule, element, BACKWARD)) {
				c.metadata.used = true;
				matched = true;
			}
		}
		if (!matched) return false;
	}
	return matched;
}

/**
 * @param {Compiler.AST.CSS.RelativeSelector} relative_selector
 * @param {Compiler.AST.CSS.RelativeSelector[]} relative_selectors
 * @param {number} from
 * @param {number} to
 * @param {Compiler.AST.CSS.Rule} rule
 * @param {Compiler.AST.RegularElement | Compiler.AST.SvelteElement | Compiler.AST.RenderTag | Compiler.AST.Component | Compiler.AST.SvelteComponent | Compiler.AST.SvelteSelf} node
 * @param {Direction} direction
 * @returns {boolean}
 */
function apply_combinator(relative_selector, relative_selectors, from, to, rule, node, direction) {
	const combinator =
		direction == FORWARD
			? from < to
				? relative_selectors[from].combinator
				: undefined
			: relative_selector.combinator;
	if (!combinator) return true;

	switch (combinator.name) {
		case ' ':
		case '>': {
			const is_adjacent = combinator.name === '>';
			const parents =
				direction === FORWARD
					? get_descendant_elements(node, is_adjacent)
					: get_ancestor_elements(node, is_adjacent);
			let parent_matched = false;

			for (const parent of parents) {
				if (apply_selector(relative_selectors, rule, parent, direction, from, to)) {
					parent_matched = true;
				}
			}

			return (
				parent_matched ||
				(direction === BACKWARD &&
					(!is_adjacent || parents.length === 0) &&
					every_is_global(relative_selectors, from, to, rule))
			);
		}

		case '+':
		case '~': {
			const siblings = get_possible_element_siblings(node, direction, combinator.name === '+');

			let sibling_matched = false;

			for (const possible_sibling of siblings.keys()) {
				// `{@render foo()}<p>foo</p>` with `:global(.x) + p` is a match
				if (
					possible_sibling.type === 'RenderTag' ||
					possible_sibling.type === 'SlotElement' ||
					possible_sibling.type === 'Component'
				) {
					if (to - from === 1 && relative_selectors[from].metadata.is_global)
						sibling_matched = true;
					if (possible_sibling.type !== 'Component' || !scoped_component_styles) continue;
				}
				if (apply_selector(relative_selectors, rule, possible_sibling, direction, from, to)) {
					sibling_matched = true;
				}
			}

			return (
				sibling_matched ||
				(direction === BACKWARD &&
					get_element_parent(node) === null &&
					every_is_global(relative_selectors, from, to, rule))
			);
		}

		default:
			// TODO other combinators
			return true;
	}
}

/**
 * @param {Compiler.AST.CSS.RelativeSelector[]} relative_selectors
 * @param {number} from
 * @param {number} to
 * @param {Compiler.AST.CSS.Rule} rule
 * @returns {boolean}
 */
function every_is_global(relative_selectors, from, to, rule) {
	for (let i = from; i < to; i++) {
		if (!is_global(relative_selectors[i], rule)) return false;
	}
	return true;
}

/**
 * Returns `true` if the relative selector is global, meaning
 * it's a `:global(...)` or unscopeable selector, or
 * is an `:is(...)` or `:where(...)` selector that contains
 * a global selector
 * @param {Compiler.AST.CSS.RelativeSelector} selector
 * @param {Compiler.AST.CSS.Rule} rule
 * @returns {boolean}
 */
function is_global(selector, rule) {
	if (selector.metadata.is_global || selector.metadata.is_global_like) {
		return true;
	}

	let explicitly_global = false;

	for (const s of selector.selectors) {
		/** @type {Compiler.AST.CSS.SelectorList | null} */
		let selector_list = null;
		let can_be_global = false;
		let owner = rule;

		if (s.type === 'PseudoClassSelector') {
			if ((s.name === 'is' || s.name === 'where') && s.args) {
				selector_list = s.args;
			} else {
				can_be_global = is_unscoped_pseudo_class(s);
			}
		}

		if (s.type === 'NestingSelector') {
			owner = /** @type {Compiler.AST.CSS.Rule} */ (rule.metadata.parent_rule);
			selector_list = owner.prelude;
		}

		const has_global_selectors = !!selector_list?.children.some((complex_selector) => {
			return complex_selector.children.every((relative_selector) =>
				is_global(relative_selector, owner)
			);
		});
		explicitly_global ||= has_global_selectors;

		if (!has_global_selectors && !can_be_global) {
			return false;
		}
	}

	return explicitly_global || selector.selectors.length === 0;
}

const regex_backslash_and_following_character = /\\(.)/g;

/**
 * Ensure that `element` satisfies each simple selector in `relative_selector`
 *
 * @param {Compiler.AST.CSS.RelativeSelector} relative_selector
 * @param {Compiler.AST.CSS.Rule} rule
 * @param {Compiler.AST.RegularElement | Compiler.AST.SvelteElement} element
 * @param {Direction} direction
 * @returns {boolean}
 */
function relative_selector_might_apply_to_node(relative_selector, rule, element, direction) {
	/** @type {boolean | undefined} */
	let include_self;

	for (const selector of relative_selector.selectors) {
		// Handle :has(...) selectors inline to avoid allocating temporary arrays
		if (selector.type === 'PseudoClassSelector' && selector.name === 'has' && selector.args) {
			// Lazy-compute include_self on first :has encounter
			if (include_self === undefined) {
				// If this is a :has inside a global selector, we gotta include the element itself, too,
				// because the global selector might be for an element that's outside the component,
				// e.g. :root:has(.scoped), :global(.foo):has(.scoped), or :root { &:has(.scoped) {} }
				const rules = get_parent_rules(rule);
				include_self =
					rules.some((r) =>
						r.prelude.children.some((c) => c.children.some((s) => is_global(s, r)))
					) ||
					rules[rules.length - 1].prelude.children.some((c) =>
						c.children.some((r) =>
							r.selectors.some(
								(s) =>
									s.type === 'PseudoClassSelector' &&
									(s.name === 'root' || (s.name === 'global' && s.args))
							)
						)
					);
			}

			// :has(...) is special in that it means "look downwards in the CSS tree". Since our matching algorithm goes
			// upwards and back-to-front, we need to first check the selectors inside :has(...), then check the rest of the
			// selector in a way that is similar to ancestor matching. In a sense, we're treating `.x:has(.y)` as `.x .y`.
			const complex_selectors = /** @type {Compiler.AST.CSS.SelectorList} */ (selector.args)
				.children;
			let matched = false;

			for (const complex_selector of complex_selectors) {
				const [first, ...rest] = truncate(complex_selector);
				// if it was just a :global(...)
				if (!first) {
					complex_selector.metadata.used = true;
					matched = true;
					continue;
				}

				if (include_self) {
					const selector_including_self = [
						first.combinator ? { ...first, combinator: null } : first,
						...rest
					];
					if (apply_selector(selector_including_self, rule, element, FORWARD)) {
						complex_selector.metadata.used = true;
						matched = true;
					}
				}

				const selector_excluding_self = [
					any_selector,
					first.combinator ? first : { ...first, combinator: descendant_combinator },
					...rest
				];
				if (apply_selector(selector_excluding_self, rule, element, FORWARD)) {
					complex_selector.metadata.used = true;
					matched = true;
				}
			}

			if (!matched) {
				return false;
			}

			continue;
		}

		if (selector.type === 'Percentage' || selector.type === 'Nth') continue;

		const name = selector.name.includes('\\')
			? selector.name.replace(regex_backslash_and_following_character, '$1')
			: selector.name;

		switch (selector.type) {
			case 'PseudoClassSelector': {
				if (name === 'host' || name === 'root') return false;

				if (
					name === 'global' &&
					selector.args !== null &&
					relative_selector.selectors.length === 1
				) {
					const args = selector.args;
					const complex_selector = args.children[0];
					return apply_selector(complex_selector.children, rule, element, BACKWARD);
				}

				// We came across a :global, everything beyond it is global and therefore a potential match
				if (name === 'global' && selector.args === null) return true;

				// :not(...) contents should stay unscoped. Scoping them would achieve the opposite of what we want,
				// because they are then _more_ likely to bleed out of the component. The exception is complex selectors
				// with descendants, in which case we scope them all.
				if (name === 'not' && selector.args) {
					for (const complex_selector of selector.args.children) {
						walk(complex_selector, null, {
							ComplexSelector(node, context) {
								node.metadata.used = true;
								context.next();
							}
						});
						const relative = truncate(complex_selector);

						if (complex_selector.children.length > 1) {
							// foo:not(bar foo) means that bar is an ancestor of foo (side note: ending with foo is the only way the selector make sense).
							// We can't fully check if that actually matches with our current algorithm, so we just assume it does.
							// The result may not match a real element, so the only drawback is the missing prune.
							for (const selector of relative) {
								selector.metadata.scoped = true;
							}

							/** @type {Compiler.AST.RegularElement | Compiler.AST.SvelteElement | null} */
							let el = element;
							while (el) {
								el.metadata.scoped = true;
								el = get_element_parent(el);
							}
						}
					}

					break;
				}

				if ((name === 'is' || name === 'where') && selector.args) {
					let matched = false;

					for (const complex_selector of selector.args.children) {
						const relative = truncate(complex_selector);
						const is_global = relative.length === 0;

						if (is_global) {
							complex_selector.metadata.used = true;
							matched = true;
						} else if (apply_selector(relative, rule, element, BACKWARD)) {
							complex_selector.metadata.used = true;
							matched = true;
						} else if (complex_selector.children.length > 1 && (name == 'is' || name == 'where')) {
							// foo :is(bar baz) can also mean that bar is an ancestor of foo, and baz a descendant.
							// We can't fully check if that actually matches with our current algorithm, so we just assume it does.
							// The result may not match a real element, so the only drawback is the missing prune.
							complex_selector.metadata.used = true;
							matched = true;
							for (const selector of relative) {
								selector.metadata.scoped = true;
							}
						}
					}

					if (!matched) {
						return false;
					}
				}

				break;
			}

			case 'PseudoElementSelector': {
				break;
			}

			case 'AttributeSelector': {
				const whitelisted = whitelist_attribute_selector.get(element.name.toLowerCase());
				if (
					!whitelisted?.includes(selector.name.toLowerCase()) &&
					!attribute_matches(
						element,
						selector.name,
						selector.value && unquote(selector.value),
						selector.matcher,
						(selector.flags?.includes('i') ?? false) ||
							(!selector.flags?.includes('s') &&
								case_insensitive_attributes.has(selector.name.toLowerCase()))
					)
				) {
					return false;
				}
				break;
			}

			case 'ClassSelector': {
				if (!attribute_matches(element, 'class', name, '~=', false)) {
					return false;
				}

				break;
			}

			case 'IdSelector': {
				if (!attribute_matches(element, 'id', name, '=', false)) {
					return false;
				}

				break;
			}

			case 'TypeSelector': {
				if (
					element.name.toLowerCase() !== name.toLowerCase() &&
					name !== '*' &&
					element.type !== 'SvelteElement'
				) {
					return false;
				}

				break;
			}

			case 'NestingSelector': {
				let matched = false;

				const parent = /** @type {Compiler.AST.CSS.Rule} */ (rule.metadata.parent_rule);

				for (const complex_selector of parent.prelude.children) {
					if (
						apply_selector(get_relative_selectors(complex_selector), parent, element, direction) ||
						complex_selector.children.every((s) => is_global(s, parent))
					) {
						complex_selector.metadata.used = true;
						matched = true;
					}
				}

				if (!matched) {
					return false;
				}

				break;
			}
		}
	}

	// possible match
	return true;
}

/**
 * @param {any} operator
 * @param {any} expected_value
 * @param {any} case_insensitive
 * @param {any} value
 */
function test_attribute(operator, expected_value, case_insensitive, value) {
	if (case_insensitive) {
		expected_value = expected_value.toLowerCase();
		value = value.toLowerCase();
	}
	switch (operator) {
		case '=':
			return value === expected_value;
		case '~=':
			return value.split(/\s/).includes(expected_value);
		case '|=':
			return `${value}-`.startsWith(`${expected_value}-`);
		case '^=':
			return value.startsWith(expected_value);
		case '$=':
			return value.endsWith(expected_value);
		case '*=':
			return value.includes(expected_value);
		default:
			throw new Error("this shouldn't happen");
	}
}

/**
 * @param {Compiler.AST.RegularElement | Compiler.AST.SvelteElement | Compiler.AST.Component} node
 * @param {string} name
 * @param {string | null} expected_value
 * @param {string | null} operator
 * @param {boolean} case_insensitive
 */
function attribute_matches(node, name, expected_value, operator, case_insensitive) {
	const name_lower = name.toLowerCase();

	for (const attribute of node.attributes) {
		if (attribute.type === 'SpreadAttribute') return true;
		if (attribute.type === 'BindDirective' && attribute.name === name) return true;
		// match attributes against the corresponding directive but bail out on exact matching
		if (attribute.type === 'StyleDirective' && name_lower === 'style') return true;
		if (attribute.type === 'ClassDirective' && name_lower === 'class') {
			if (operator === '~=') {
				if (attribute.name === expected_value) return true;
			} else {
				return true;
			}
		}

		if (attribute.type !== 'Attribute') continue;
		if (
			node.type === 'Component'
				? attribute.name !== name
				: attribute.name.toLowerCase() !== name_lower
		)
			continue;

		if (attribute.value === true)
			return (
				operator === null ||
				(node.type === 'Component' &&
					test_attribute(operator, expected_value, case_insensitive, 'true'))
			);
		if (expected_value === null) return true;

		if (is_text_attribute(attribute)) {
			const matches = test_attribute(
				operator,
				expected_value,
				case_insensitive,
				attribute.value[0].data
			);
			// continue if we still may match against a class/style directive
			if (!matches && (name_lower === 'class' || name_lower === 'style')) continue;
			return matches;
		}

		const chunks = get_attribute_chunks(attribute.value);
		const possible_values = new Set();

		/** @type {string[]} */
		let prev_values = [];
		for (const chunk of chunks) {
			const current_possible_values = get_possible_values(chunk, name_lower === 'class');

			// impossible to find out all combinations
			if (!current_possible_values) return true;

			if (prev_values.length > 0) {
				/** @type {string[]} */
				const start_with_space = [];

				/** @type {string[]} */
				const remaining = [];

				current_possible_values.forEach((current_possible_value) => {
					if (regex_starts_with_whitespace.test(current_possible_value)) {
						start_with_space.push(current_possible_value);
					} else {
						remaining.push(current_possible_value);
					}
				});
				if (remaining.length > 0) {
					if (start_with_space.length > 0) {
						prev_values.forEach((prev_value) => possible_values.add(prev_value));
					}

					/** @type {string[]} */
					const combined = [];

					prev_values.forEach((prev_value) => {
						remaining.forEach((value) => {
							combined.push(prev_value + value);
						});
					});
					prev_values = combined;
					start_with_space.forEach((value) => {
						if (regex_ends_with_whitespace.test(value)) {
							possible_values.add(value);
						} else {
							prev_values.push(value);
						}
					});
					continue;
				} else {
					prev_values.forEach((prev_value) => possible_values.add(prev_value));
					prev_values = [];
				}
			}
			current_possible_values.forEach((current_possible_value) => {
				if (regex_ends_with_whitespace.test(current_possible_value)) {
					possible_values.add(current_possible_value);
				} else {
					prev_values.push(current_possible_value);
				}
			});
			if (prev_values.length < current_possible_values.length) {
				prev_values.push(' ');
			}
			if (prev_values.length > 20) {
				// might grow exponentially, bail out
				return true;
			}
		}
		prev_values.forEach((prev_value) => possible_values.add(prev_value));

		for (const value of possible_values) {
			if (test_attribute(operator, expected_value, case_insensitive, value)) return true;
		}
	}

	return false;
}

/** @param {string} str */
function unquote(str) {
	if ((str[0] === str[str.length - 1] && str[0] === "'") || str[0] === '"') {
		return str.slice(1, str.length - 1);
	}
	return str;
}

/**
 * @param {Compiler.AST.RegularElement | Compiler.AST.SvelteElement | Compiler.AST.RenderTag | Compiler.AST.Component | Compiler.AST.SvelteComponent | Compiler.AST.SvelteSelf} node
 * @param {boolean} adjacent_only
 * @param {Set<Compiler.AST.SnippetBlock>} seen
 */
function get_ancestor_elements(node, adjacent_only, seen = new Set()) {
	/** @type {Array<Compiler.AST.RegularElement | Compiler.AST.SvelteElement>} */
	const ancestors = [];

	const path = node.metadata.path;
	let i = path.length;

	while (i--) {
		const parent = path[i];

		if (parent.type === 'SnippetBlock') {
			if (!seen.has(parent)) {
				seen.add(parent);

				for (const site of parent.metadata.sites) {
					ancestors.push(...get_ancestor_elements(site, adjacent_only, seen));
				}
			}

			break;
		}

		if (parent.type === 'RegularElement' || parent.type === 'SvelteElement') {
			// Special handling for <option> inside <select>: elements inside <option> should
			// also be considered descendants of <selectedcontent>, which clones the selected option's content
			if (parent.type === 'RegularElement' && parent.name === 'option') {
				const is_direct_child = ancestors.length === 0;

				const select_element = path.findLast(
					(element, j) => element.type === 'RegularElement' && element.name === 'select' && j < i
				);

				if (select_element && (!adjacent_only || is_direct_child)) {
					/** @type {Compiler.AST.RegularElement | null} */
					let selectedcontent_element = null;
					walk(select_element, null, {
						RegularElement(child, context) {
							if (child.name === 'selectedcontent') {
								selectedcontent_element = child;
								context.stop();
								return;
							}
							context.next();
						}
					});

					if (adjacent_only && is_direct_child && selectedcontent_element) {
						return [selectedcontent_element, parent];
					} else if (selectedcontent_element) {
						ancestors.push(selectedcontent_element);
					}
				}
			}

			ancestors.push(parent);

			if (adjacent_only) {
				break;
			}
		}
	}

	return ancestors;
}

/**
 * @param {Compiler.AST.RegularElement | Compiler.AST.SvelteElement | Compiler.AST.RenderTag | Compiler.AST.Component | Compiler.AST.SvelteComponent | Compiler.AST.SvelteSelf} node
 * @param {boolean} adjacent_only
 * @param {Set<Compiler.AST.SnippetBlock>} seen
 */
function get_descendant_elements(node, adjacent_only, seen = new Set()) {
	/** @type {Array<Compiler.AST.RegularElement | Compiler.AST.SvelteElement | Compiler.AST.Component>} */
	const descendants = [];

	/**
	 * @param {Compiler.AST.SvelteNode} node
	 */
	function walk_children(node) {
		walk(node, null, {
			_(node, context) {
				if (node.type === 'RegularElement' || node.type === 'SvelteElement') {
					descendants.push(node);

					if (!adjacent_only) {
						context.next();
					}
				} else if (scoped_component_styles && node.type === 'Component') {
					descendants.push(node);
					context.next();
				} else if (node.type === 'RenderTag') {
					for (const snippet of node.metadata.snippets) {
						if (seen.has(snippet)) continue;

						seen.add(snippet);
						walk_children(snippet.body);
					}
				} else {
					context.next();
				}
			}
		});
	}

	walk_children(node.type === 'RenderTag' ? node : node.fragment);

	// Special handling for <selectedcontent>: it clones the content of the selected <option>,
	// so descendants of <option> elements in the same <select> should also be considered descendants
	if (node.type === 'RegularElement' && node.name === 'selectedcontent') {
		const path = node.metadata.path;
		const select_element = path.findLast(
			(/** @type {Compiler.AST.SvelteNode} */ element) =>
				element.type === 'RegularElement' && element.name === 'select'
		);

		if (select_element) {
			walk(
				select_element,
				{ inside_option: false },
				{
					_(child, context) {
						if (child.type === 'RegularElement' && child.name === 'option') {
							context.next({ inside_option: true });
						} else if (context.state.inside_option) {
							walk_children(child);
						} else {
							context.next();
						}
					}
				}
			);
		}
	}

	return descendants;
}

/**
 * @param {Compiler.AST.RegularElement | Compiler.AST.SvelteElement | Compiler.AST.RenderTag | Compiler.AST.Component | Compiler.AST.SvelteComponent | Compiler.AST.SvelteSelf} node
 * @returns {Compiler.AST.RegularElement | Compiler.AST.SvelteElement | null}
 */
function get_element_parent(node) {
	let path = node.metadata.path;
	let i = path.length;

	while (i--) {
		const parent = path[i];

		if (parent.type === 'RegularElement' || parent.type === 'SvelteElement') {
			return parent;
		}
	}

	return null;
}

/**
 * @param {Compiler.AST.RegularElement | Compiler.AST.SvelteElement | Compiler.AST.RenderTag | Compiler.AST.Component | Compiler.AST.SvelteComponent | Compiler.AST.SvelteSelf} node
 * @param {Direction} direction
 * @param {boolean} adjacent_only
 * @param {Set<Compiler.AST.SnippetBlock>} seen
 * @returns {Map<Compiler.AST.RegularElement | Compiler.AST.SvelteElement | Compiler.AST.SlotElement | Compiler.AST.RenderTag | Compiler.AST.Component, NodeExistsValue>}
 */
function get_possible_element_siblings(node, direction, adjacent_only, seen = new Set()) {
	/** @type {Map<Compiler.AST.RegularElement | Compiler.AST.SvelteElement | Compiler.AST.SlotElement | Compiler.AST.RenderTag | Compiler.AST.Component, NodeExistsValue>} */
	const result = new Map();
	const path = node.metadata.path;

	/** @type {Compiler.AST.SvelteNode} */
	let current = node;

	let i = path.length;

	while (i--) {
		const fragment = /** @type {Compiler.AST.Fragment} */ (path[i--]);
		let j = fragment.nodes.indexOf(current) + (direction === FORWARD ? 1 : -1);

		while (j >= 0 && j < fragment.nodes.length) {
			const node = fragment.nodes[j];

			if (node.type === 'RegularElement') {
				const has_slot_attribute = node.attributes.some(
					(attr) => attr.type === 'Attribute' && attr.name.toLowerCase() === 'slot'
				);

				if (!has_slot_attribute) {
					result.set(node, NODE_DEFINITELY_EXISTS);

					if (adjacent_only) {
						return result;
					}
				}
				// Special case: slots, render tags and svelte:element tags could resolve to no siblings,
				// so we want to continue until we find a definite sibling even with the adjacent-only combinator
			} else if (is_block(node) || node.type === 'Component') {
				if (node.type === 'SlotElement' || node.type === 'Component') {
					result.set(node, NODE_PROBABLY_EXISTS);
				}

				const possible_last_child = get_possible_nested_siblings(node, direction, adjacent_only);
				add_to_map(possible_last_child, result);
				if (
					adjacent_only &&
					node.type !== 'Component' &&
					has_definite_elements(possible_last_child)
				) {
					return result;
				}
			} else if (node.type === 'SvelteElement') {
				result.set(node, NODE_PROBABLY_EXISTS);
			} else if (node.type === 'RenderTag') {
				result.set(node, NODE_PROBABLY_EXISTS);
				for (const snippet of node.metadata.snippets) {
					add_to_map(get_possible_nested_siblings(snippet, direction, adjacent_only), result);
				}
			}

			j = direction === FORWARD ? j + 1 : j - 1;
		}

		current = path[i];

		if (!current) break;

		if (
			current.type === 'Component' ||
			current.type === 'SvelteComponent' ||
			current.type === 'SvelteSelf'
		) {
			continue;
		}

		if (current.type === 'SnippetBlock') {
			if (seen.has(current)) break;
			seen.add(current);

			for (const site of current.metadata.sites) {
				const siblings = get_possible_element_siblings(site, direction, adjacent_only, seen);
				add_to_map(siblings, result);

				if (adjacent_only && current.metadata.sites.size === 1 && has_definite_elements(siblings)) {
					return result;
				}
			}
		}

		if (!is_block(current)) break;

		if (current.type === 'EachBlock' && fragment === current.body) {
			// `{#each ...}<a /><b />{/each}` — `<b>` can be previous sibling of `<a />`
			add_to_map(get_possible_nested_siblings(current, direction, adjacent_only), result);
		}
	}

	return result;
}

/**
 * @param {Compiler.AST.EachBlock | Compiler.AST.IfBlock | Compiler.AST.AwaitBlock | Compiler.AST.KeyBlock | Compiler.AST.SlotElement | Compiler.AST.SnippetBlock | Compiler.AST.Component} node
 * @param {Direction} direction
 * @param {boolean} adjacent_only
 * @param {Set<Compiler.AST.SnippetBlock>} seen
 * @returns {Map<Compiler.AST.RegularElement | Compiler.AST.SvelteElement | Compiler.AST.Component, NodeExistsValue>}
 */
function get_possible_nested_siblings(node, direction, adjacent_only, seen = new Set()) {
	/** @type {Array<Compiler.AST.Fragment | undefined | null>} */
	let fragments = [];

	switch (node.type) {
		case 'EachBlock':
			fragments.push(node.body, node.fallback);
			break;

		case 'IfBlock':
			fragments.push(node.consequent, node.alternate);
			break;

		case 'AwaitBlock':
			fragments.push(node.pending, node.then, node.catch);
			break;

		case 'KeyBlock':
		case 'SlotElement':
			fragments.push(node.fragment);
			break;

		case 'SnippetBlock':
			if (seen.has(node)) {
				return new Map();
			}
			seen.add(node);
			fragments.push(node.body);
			break;

		case 'Component':
			fragments.push(node.fragment, ...[...node.metadata.snippets].map((s) => s.body));
			break;
	}

	/** @type {Map<Compiler.AST.RegularElement | Compiler.AST.SvelteElement | Compiler.AST.Component, NodeExistsValue>} NodeMap */
	const result = new Map();

	let exhaustive = node.type !== 'SlotElement' && node.type !== 'SnippetBlock';

	for (const fragment of fragments) {
		if (fragment == null) {
			exhaustive = false;
			continue;
		}

		const map = loop_child(fragment.nodes, direction, adjacent_only, seen);
		exhaustive &&= has_definite_elements(map);

		add_to_map(map, result);
	}

	if (!exhaustive) {
		for (const key of result.keys()) {
			result.set(key, NODE_PROBABLY_EXISTS);
		}
	}

	return result;
}

/**
 * @param {Map<unknown, NodeExistsValue>} result
 * @returns {boolean}
 */
function has_definite_elements(result) {
	if (result.size === 0) return false;
	for (const exist of result.values()) {
		if (exist === NODE_DEFINITELY_EXISTS) {
			return true;
		}
	}
	return false;
}

/**
 * @template T2
 * @template {T2} T1
 * @param {Map<T1, NodeExistsValue>} from
 * @param {Map<T2, NodeExistsValue>} to
 * @returns {void}
 */
function add_to_map(from, to) {
	from.forEach((exist, element) => {
		to.set(element, higher_existence(exist, to.get(element)));
	});
}

/**
 * @param {NodeExistsValue} exist1
 * @param {NodeExistsValue | undefined} exist2
 * @returns {NodeExistsValue}
 */
function higher_existence(exist1, exist2) {
	if (exist2 === undefined) return exist1;
	return exist1 > exist2 ? exist1 : exist2;
}

/**
 * @param {Compiler.AST.SvelteNode[]} children
 * @param {Direction} direction
 * @param {boolean} adjacent_only
 * @param {Set<Compiler.AST.SnippetBlock>} seen
 */
function loop_child(children, direction, adjacent_only, seen) {
	/** @type {Map<Compiler.AST.RegularElement | Compiler.AST.SvelteElement | Compiler.AST.Component, NodeExistsValue>} */
	const result = new Map();

	let i = direction === FORWARD ? 0 : children.length - 1;

	while (i >= 0 && i < children.length) {
		const child = children[i];

		if (child.type === 'RegularElement') {
			result.set(child, NODE_DEFINITELY_EXISTS);
			if (adjacent_only) {
				break;
			}
		} else if (
			child.type === 'SvelteElement' ||
			(scoped_component_styles && child.type === 'Component')
		) {
			result.set(child, NODE_PROBABLY_EXISTS);
		} else if (child.type === 'RenderTag') {
			for (const snippet of child.metadata.snippets) {
				add_to_map(get_possible_nested_siblings(snippet, direction, adjacent_only, seen), result);
			}
		} else if (is_block(child)) {
			const child_result = get_possible_nested_siblings(child, direction, adjacent_only, seen);
			add_to_map(child_result, result);
			if (adjacent_only && has_definite_elements(child_result)) {
				break;
			}
		}

		i = direction === FORWARD ? i + 1 : i - 1;
	}

	return result;
}

/**
 * @param {Compiler.AST.SvelteNode} node
 * @returns {node is Compiler.AST.IfBlock | Compiler.AST.EachBlock | Compiler.AST.AwaitBlock | Compiler.AST.KeyBlock | Compiler.AST.SlotElement}
 */
function is_block(node) {
	return (
		node.type === 'IfBlock' ||
		node.type === 'EachBlock' ||
		node.type === 'AwaitBlock' ||
		node.type === 'KeyBlock' ||
		node.type === 'SlotElement'
	);
}
