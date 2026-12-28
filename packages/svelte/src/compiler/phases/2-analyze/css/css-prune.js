/** @import * as Compiler from '#compiler' */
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
/** @typedef {Compiler.AST.RegularElement | Compiler.AST.SvelteElement} Element */
/** @typedef {Element | Compiler.AST.HtmlTag} Sibling */
/** @typedef {{snippet: Compiler.AST.SnippetBlock, render: Compiler.AST.RenderTag, parent?: RenderSite, key: string}} RenderSite */
/** @typedef {{pending: Element[], in_not: boolean, unscoped?: boolean, site?: RenderSite, in_unresolved?: boolean}} MatchContext */
/** @typedef {{direction: Direction, adjacent_only: boolean, match: MatchContext}} SiblingSearch */
/** @typedef {Sibling | {type: 'Rendered', node: Sibling, site: RenderSite}} Candidate */
/** @typedef {Candidate | Compiler.AST.SlotElement | Compiler.AST.RenderTag | Compiler.AST.Component} PossibleSibling */
/** @typedef {Map<Sibling | string, boolean>[]} NotMatches */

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
 */
export function prune(stylesheet, elements) {
	/** @type {MatchContext} */
	const match = { pending: [], in_not: false };

	walk(/** @type {Compiler.AST.CSS.Node} */ (stylesheet), null, {
		Rule(node, context) {
			if (node.metadata.is_global_block) {
				context.visit(node.prelude);
			} else {
				context.next();
			}
		},
		ComplexSelector(node) {
			const selectors = get_relative_selectors(node);
			const rule = /** @type {Compiler.AST.CSS.Rule} */ (node.metadata.rule);

			// Global and ICSS export rules do not depend on an element in this component
			if (every_is_global(selectors, 0, selectors.length, rule)) {
				node.metadata.used = true;
			}

			for (const element of elements) {
				if (
					// Elements rendered through <svelte:head> are not style-scopable.
					// Prevent css hash injection (class="s-...") on tags like <meta>, <link>, <script>.
					!is_inside_svelte_head(element) &&
					apply_selector(selectors, rule, element, BACKWARD, match)
				) {
					if (match.pending.length) {
						for (const el of match.pending) el.metadata.scoped = true;
						match.pending.length = 0;
					}
					node.metadata.used = true;
				}
			}

			// note: we don't call context.next() here, we only recurse into
			// selectors that don't belong to rules (i.e. inside `:is(...)` etc)
			// when we encounter them below
		}
	});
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
 * @param {Sibling} element
 * @param {Direction} direction
 * @param {MatchContext} match
 * @param {number} [from]
 * @param {number} [to]
 * @param {NotMatches} [not_matches]
 * @returns {boolean}
 */
function apply_selector(
	relative_selectors,
	rule,
	element,
	direction,
	match,
	from = 0,
	to = relative_selectors.length,
	not_matches = match.in_not && relative_selectors.length > 2
		? relative_selectors.map(() => new Map())
		: undefined
) {
	if (from >= to) return false;

	const selector_index = direction === FORWARD ? from : to - 1;
	const relative_selector = relative_selectors[selector_index];
	const rest_from = direction === FORWARD ? from + 1 : from;
	const rest_to = direction === FORWARD ? to : to - 1;

	// A chain of `~` or descendant combinators can reach the same element many times.
	// Reuse matches at this selector position only within the same render site.
	const matches = not_matches?.[selector_index];
	const key = matches && match.site ? match.site.key + element.start : element;
	const cached = matches?.get(key);
	if (cached !== undefined) return cached;

	// A nested selector like :is(h3) can match before the rest of
	// h4 + :is(h3) fails. Only scope elements on complete paths.
	const checkpoint = match.pending.length;

	const { metadata, selectors } = relative_selector;
	const global = match.in_not && (metadata.is_global || metadata.is_global_like);
	const outer_global = is_outer_global(relative_selector);
	const check_tag = match.in_not && element.type !== 'HtmlTag' && (global || outer_global);
	const matched =
		(!check_tag || global_might_match(relative_selector, element)) &&
		(global ||
			relative_selector_might_apply_to_node(relative_selector, rule, element, direction, match)) &&
		apply_combinator(
			relative_selectors,
			rest_from,
			rest_to,
			rule,
			element,
			direction,
			match,
			not_matches
		);

	matches?.set(key, matched);

	if (!matched) {
		if (match.pending.length > checkpoint) match.pending.length = checkpoint;
		return false;
	}

	if (element.type === 'HtmlTag' || global || match.unscoped) return true;
	if (!outer_global) metadata.scoped = true;
	if (!match.in_not) {
		element.metadata.scoped = true;
		return true;
	}

	// :global(h3):has(i) scopes the child. Standalone :is() and :where()
	// also leave scoping to their arguments.
	if (outer_global || relative_selector === any_selector) return true;
	const [first] = selectors;
	if (selectors.length === 1 && first.type === 'PseudoClassSelector') {
		if (first.name === 'is' || first.name === 'where') return true;
	}

	if (excluded_by_sibling(selectors, element)) {
		// For h3:not(h2 + h3), retain h2 in case another rule scopes h3.
		for (let i = match.pending.length - 1; i >= checkpoint; i--) {
			if (match.pending[i] === element) match.pending.splice(i, 1);
		}
	} else {
		match.pending.push(element);
	}

	return true;
}

/**
 * @param {Compiler.AST.CSS.RelativeSelector[]} relative_selectors
 * @param {number} from
 * @param {number} to
 * @param {Compiler.AST.CSS.Rule} rule
 * @param {Sibling} node
 * @param {Direction} direction
 * @param {MatchContext} match
 * @param {NotMatches | undefined} not_matches
 * @returns {boolean}
 */
function apply_combinator(relative_selectors, from, to, rule, node, direction, match, not_matches) {
	// The combinator is stored on the selector to the right of the gap.
	const combinator = relative_selectors[direction === FORWARD ? from : to]?.combinator;
	if (!combinator) return true;

	// Visit every candidate so all matching paths receive the scope class.
	/** @param {Candidate} candidate */
	function apply_candidate(candidate) {
		const el = candidate.type === 'Rendered' ? candidate.node : candidate;
		const site = candidate.type === 'Rendered' ? candidate.site : undefined;
		const ctx = site === match.site ? match : { ...match, site };
		return apply_selector(relative_selectors, rule, el, direction, ctx, from, to, not_matches);
	}

	switch (combinator.name) {
		case ' ':
		case '>': {
			const is_adjacent = combinator.name === '>';
			const parents =
				direction === FORWARD
					? get_descendant_elements(node, is_adjacent, match)
					: get_ancestor_elements(node, is_adjacent, match.site);
			let parent_matched = false;

			for (const parent of parents) {
				if (apply_candidate(parent)) {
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
			const { siblings, boundary } = get_possible_element_siblings(node, {
				direction,
				adjacent_only: combinator.name === '+',
				match
			});

			// One `{@html ...}` block can render several consecutive siblings.
			if (node.type === 'HtmlTag') siblings.set(candidate(node, match.site), NODE_PROBABLY_EXISTS);

			let sibling_matched = false;

			for (const possible_sibling of siblings.keys()) {
				if (possible_sibling.type === 'HtmlTag' && !match.in_not) continue;
				if (
					possible_sibling.type === 'RenderTag' ||
					possible_sibling.type === 'SlotElement' ||
					possible_sibling.type === 'Component'
				) {
					// `{@render foo()}<p>foo</p>` with `:global(.x) + p` is a match
					if (to - from === 1 && relative_selectors[from].metadata.is_global) {
						sibling_matched = true;
					}
					continue;
				}

				if (apply_candidate(possible_sibling)) {
					sibling_matched = true;
				}
			}

			return (
				sibling_matched ||
				(direction === BACKWARD &&
					get_element_parent(node) === null &&
					(!match.in_not || !boundary) &&
					every_is_global(relative_selectors, from, to, rule))
			);
		}

		default:
			// TODO other combinators
			return true;
	}
}

/** @param {Compiler.AST.RegularElement} node */
function has_slot_attribute(node) {
	return node.attributes.some(
		(attr) => attr.type === 'Attribute' && attr.name.toLowerCase() === 'slot'
	);
}

/** @param {Compiler.AST.CSS.RelativeSelector} selector */
function bare_tag(selector) {
	const [first] = selector.selectors;
	return selector.selectors.length === 1 && first.type === 'TypeSelector' ? first.name : null;
}

/**
 * Only prove a nested :not(a + b) false for adjacent tags in the same fragment.
 * Blocks and raw HTML can insert elements, and slots can render them separately.
 * @param {Compiler.AST.CSS.SimpleSelector[]} selectors
 * @param {Element} element
 */
function excluded_by_sibling(selectors, element) {
	if (element.type !== 'RegularElement') return false;

	for (const s of selectors) {
		if (s.type !== 'PseudoClassSelector' || s.name !== 'not' || !s.args) continue;
		const fragment = element.metadata.path.at(-1);
		if (fragment?.type !== 'Fragment' || has_slot_attribute(element)) return false;

		const { nodes } = fragment;
		let i = nodes.indexOf(element) - 1;
		while (i >= 0 && (nodes[i].type === 'Text' || nodes[i].type === 'Comment')) i--;
		const prev = nodes[i];
		if (prev?.type !== 'RegularElement' || has_slot_attribute(prev)) return false;

		for (const { children } of s.args.children) {
			const [left, right] = children;
			if (
				children.length === 2 &&
				right.combinator?.name === '+' &&
				bare_tag(left) === prev.name &&
				bare_tag(right) === element.name
			) {
				return true;
			}
		}
	}

	return false;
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
 * A global class can change at runtime, but a known sibling's tag cannot.
 * @param {Compiler.AST.CSS.RelativeSelector} selector
 * @param {Element} element
 */
function global_might_match(selector, element) {
	/** @param {Compiler.AST.CSS.SimpleSelector | undefined} tag */
	const possible = (tag) =>
		tag?.type !== 'TypeSelector' || tag.name.includes('\\') || type_matches(tag.name, element);

	const [first] = selector.selectors;
	if (first.type === 'PseudoClassSelector' && first.name === 'global' && first.args) {
		return first.args.children.some(({ children }) => possible(children.at(-1)?.selectors[0]));
	}
	return possible(first);
}

/**
 * @param {string} name
 * @param {Element} element
 */
function type_matches(name, element) {
	return (
		name === '*' ||
		element.type === 'SvelteElement' ||
		element.name.toLowerCase() === name.toLowerCase()
	);
}

/**
 * Ensure that `element` satisfies each simple selector in `relative_selector`
 *
 * @param {Compiler.AST.CSS.RelativeSelector} relative_selector
 * @param {Compiler.AST.CSS.Rule} rule
 * @param {Sibling} element
 * @param {Direction} direction
 * @param {MatchContext} match
 * @returns {boolean}
 */
function relative_selector_might_apply_to_node(relative_selector, rule, element, direction, match) {
	/** @type {boolean | undefined} */
	let include_self;

	for (const selector of relative_selector.selectors) {
		if (selector.type === 'Percentage' || selector.type === 'Nth') continue;

		const name = selector.name.includes('\\')
			? selector.name.replace(regex_backslash_and_following_character, '$1')
			: selector.name;

		if (
			selector.type === 'PseudoClassSelector' &&
			(name === 'is' || name === 'where') &&
			selector.args
		) {
			let matched = false;
			// In a mixed global list, match simple alternatives without adding
			// a scope class. Complex alternatives can still have local siblings.
			const mixed = match.in_not && !match.unscoped && is_global(relative_selector, rule);

			for (const complex_selector of selector.args.children) {
				const relative = match.in_not ? complex_selector.children : truncate(complex_selector);
				const context = mixed && relative.length === 1 ? { ...match, unscoped: true } : match;

				if (!relative.length || apply_selector(relative, rule, element, BACKWARD, context)) {
					complex_selector.metadata.used = true;
					matched = true;
				} else if (complex_selector.children.length > 1) {
					// In foo :is(bar baz), bar could be an ancestor of foo. Keep the CSS,
					// but don't scope elements inside :not() on an assumed match.
					complex_selector.metadata.used = true;
					if (match.unscoped) continue;
					if (!match.in_not) matched = true;
					for (const selector of relative) {
						if (!match.in_not || !is_outer_global(selector)) selector.metadata.scoped = true;
					}
				}
			}

			if (!matched) return false;
			continue;
		}

		// Raw HTML can match a global alternative above, but never a local selector.
		if (element.type === 'HtmlTag') return false;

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
					if (apply_selector(selector_including_self, rule, element, FORWARD, match)) {
						complex_selector.metadata.used = true;
						matched = true;
					}
				}

				const selector_excluding_self = [
					any_selector,
					first.combinator ? first : { ...first, combinator: descendant_combinator },
					...rest
				];
				if (apply_selector(selector_excluding_self, rule, element, FORWARD, match)) {
					complex_selector.metadata.used = true;
					matched = true;
				}
			}

			if (!matched) {
				return false;
			}

			continue;
		}

		switch (selector.type) {
			case 'PseudoClassSelector': {
				if (name === 'host' || name === 'root') return false;
				if (match.in_not) {
					const first = name === 'first-child' || name === 'only-child';
					const last = name === 'last-child' || name === 'only-child';
					if (first && has_definite_sibling(element, BACKWARD, match)) return false;
					if (last && has_definite_sibling(element, FORWARD, match)) return false;
				}

				if (
					name === 'global' &&
					selector.args !== null &&
					relative_selector.selectors.length === 1
				) {
					const args = selector.args;
					const complex_selector = args.children[0];
					return apply_selector(complex_selector.children, rule, element, BACKWARD, match);
				}

				// We came across a :global, everything beyond it is global and therefore a potential match
				if (name === 'global' && selector.args === null) return true;

				// Keep every :not(...) argument. Removing one can make the rule match more elements.
				if (name === 'not' && selector.args) {
					if (match.unscoped) break;
					for (const complex_selector of selector.args.children) {
						walk(complex_selector, null, {
							ComplexSelector(node, context) {
								node.metadata.used = true;
								context.next();
							}
						});
						const relative = truncate(complex_selector);

						if (complex_selector.children.length > 1) {
							// Simple arguments stay unscoped. In p:not(h2 + p), both
							// h2 and p inside :not(...) need the scope class.
							for (const selector of relative) {
								if (!is_outer_global(selector)) selector.metadata.scoped = true;
							}

							/** @type {Compiler.AST.RegularElement | Compiler.AST.SvelteElement | null} */
							let el = element;
							while (el) {
								if (match.in_not) match.pending.push(el);
								else el.metadata.scoped = true;
								el = get_element_parent(el);
							}

							// The parent walk misses siblings and ancestors across `{@render ...}`.
							// Defer those extra classes until the entire selector matches.
							const selectors = complex_selector.children;
							if (
								relative.length > 0 &&
								(selectors.some((s) => s.combinator?.name === '+' || s.combinator?.name === '~') ||
									element.metadata.path.some((n) => n.type === 'SnippetBlock'))
							) {
								// Keep trailing globals so the match starts at the current element.
								const context = match.in_not ? match : { ...match, in_not: true };
								apply_selector(selectors, rule, element, BACKWARD, context);
							}
						}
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
				if (!type_matches(name, element)) {
					return false;
				}

				break;
			}

			case 'NestingSelector': {
				let matched = false;

				const parent = /** @type {Compiler.AST.CSS.Rule} */ (rule.metadata.parent_rule);

				for (const complex_selector of parent.prelude.children) {
					const relative = get_relative_selectors(complex_selector);
					if (
						apply_selector(relative, parent, element, direction, match) ||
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
 * @param {Compiler.AST.RegularElement | Compiler.AST.SvelteElement} node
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
		if (attribute.name.toLowerCase() !== name_lower) continue;

		if (attribute.value === true) return operator === null;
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
 * @param {Sibling | Compiler.AST.RenderTag | Compiler.AST.Component | Compiler.AST.SvelteComponent | Compiler.AST.SvelteSelf} node
 * @param {boolean} adjacent_only
 * @param {RenderSite | undefined} binding
 * @param {Set<Compiler.AST.SnippetBlock>} seen
 */
function get_ancestor_elements(node, adjacent_only, binding, seen = new Set()) {
	/** @type {Candidate[]} */
	const ancestors = [];

	const path = node.metadata.path;
	let i = path.length;

	while (i--) {
		const parent = path[i];

		if (parent.type === 'SnippetBlock') {
			if (!seen.has(parent)) {
				seen.add(parent);

				const bound = binding?.snippet === parent;
				for (const site of bound ? [binding.render] : parent.metadata.sites) {
					ancestors.push(
						...get_ancestor_elements(site, adjacent_only, bound ? binding.parent : binding, seen)
					);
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
						return [candidate(selectedcontent_element, binding), candidate(parent, binding)];
					} else if (selectedcontent_element) {
						ancestors.push(candidate(selectedcontent_element, binding));
					}
				}
			}

			ancestors.push(candidate(parent, binding));

			if (adjacent_only) {
				break;
			}
		}
	}

	return ancestors;
}

/**
 * @param {Sibling} node
 * @param {boolean} adjacent_only
 * @param {MatchContext} match
 */
function get_descendant_elements(node, adjacent_only, match) {
	/** @type {Candidate[]} */
	const descendants = [];
	if (node.type === 'HtmlTag') return descendants;
	/** @type {Set<Compiler.AST.SnippetBlock>} */
	const visited = new Set();

	/**
	 * @param {Compiler.AST.SvelteNode} node
	 * @param {MatchContext} scope
	 * @param {Set<Compiler.AST.SnippetBlock>} seen
	 */
	function walk_children(node, scope = match, seen = visited) {
		walk(node, null, {
			_(node, context) {
				if (node.type === 'RegularElement' || node.type === 'SvelteElement') {
					descendants.push(candidate(node, scope.site));

					if (!adjacent_only) {
						context.next();
					}
				} else if (node.type === 'RenderTag') {
					const local = scope.in_not && node.metadata.resolved_snippets;
					for (const snippet of local || node.metadata.snippets) {
						if (seen.has(snippet)) continue;

						const child = enter_snippet(scope, node, snippet, seen);
						walk_children(snippet.body, child.match, child.seen);
						if (local) child.seen.delete(snippet);
					}
				} else {
					context.next();
				}
			}
		});
	}

	walk_children(node.fragment);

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
 * @param {Sibling} node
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
 * @param {Sibling} node
 * @param {RenderSite | undefined} site
 * @returns {Candidate}
 */
function candidate(node, site) {
	return site ? { type: 'Rendered', node, site } : node;
}

/**
 * Remember how we entered a snippet so we leave it at the same call.
 * @param {MatchContext} match
 * @param {Compiler.AST.RenderTag} render
 * @param {Compiler.AST.SnippetBlock} snippet
 * @param {Set<Compiler.AST.SnippetBlock>} seen
 */
function enter_snippet(match, render, snippet, seen) {
	if (match.in_not) {
		const unresolved = !render.metadata.resolved_snippets;
		if (unresolved && match.in_unresolved) {
			// Nested unresolved calls share a traversal of all local snippets.
			// Their elements can belong to any call, not just the first one visited.
			match = { ...match, site: undefined };
		} else {
			const parent = match.site;
			const key = (parent?.key ?? '') + render.start + '/';
			// A passed snippet may itself call the wrapper with a different argument.
			if (unresolved) seen = new Set();
			match = {
				...match,
				in_unresolved: match.in_unresolved || unresolved,
				site: { snippet, render, parent, key }
			};
		}
	}
	return { match, seen: seen.add(snippet) };
}

/**
 * @param {Element} element
 * @param {Direction} direction
 * @param {MatchContext} match
 */
function has_definite_sibling(element, direction, match) {
	const { boundary } = get_possible_element_siblings(element, {
		direction,
		adjacent_only: true,
		match
	});
	return boundary === 'sibling';
}

/**
 * An enclosing element rules out siblings outside the component, but only a
 * definite sibling rules out `:first-child` or `:last-child`.
 * @param {Sibling | Compiler.AST.RenderTag | Compiler.AST.Component | Compiler.AST.SvelteComponent | Compiler.AST.SvelteSelf} node
 * @param {SiblingSearch} search
 * @param {Set<Compiler.AST.SnippetBlock>} seen
 * @returns {{siblings: Map<PossibleSibling, NodeExistsValue>, boundary: 'sibling' | 'parent' | null}}
 */
function get_possible_element_siblings(node, search, seen = new Set()) {
	const { direction, adjacent_only, match } = search;
	const { site } = match;
	/** @type {Map<PossibleSibling, NodeExistsValue>} */
	const result = new Map();
	const path = node.metadata.path;

	/** @type {Compiler.AST.SvelteNode} */
	let current = node;

	let i = path.length;

	while (i--) {
		const fragment = /** @type {Compiler.AST.Fragment} */ (path[i--]);
		const same_fragment = fragment === path.at(-1);
		let j = fragment.nodes.indexOf(current) + (direction === FORWARD ? 1 : -1);

		while (j >= 0 && j < fragment.nodes.length) {
			const node = fragment.nodes[j];

			if (node.type === 'RegularElement') {
				if (!has_slot_attribute(node)) {
					result.set(candidate(node, site), NODE_DEFINITELY_EXISTS);

					if (adjacent_only) {
						// A sibling from another snippet site or loop iteration isn't guaranteed.
						return { siblings: result, boundary: same_fragment ? 'sibling' : null };
					}
				}
				// Special case: slots, render tags and svelte:element tags could resolve to no siblings,
				// so we want to continue until we find a definite sibling even with the adjacent-only combinator
			} else if (is_block(node) || node.type === 'Component' || node.type === 'RenderTag') {
				const possible_last_child = get_possible_nested_siblings(node, search);
				add_to_map(possible_last_child, result);
				const definite = has_definite_elements(possible_last_child);
				if (
					node.type === 'SlotElement' ||
					node.type === 'Component' ||
					(node.type === 'RenderTag' && !definite)
				) {
					result.set(node, NODE_PROBABLY_EXISTS);
				}
				if (adjacent_only && node.type !== 'Component' && definite) {
					return { siblings: result, boundary: same_fragment ? 'sibling' : null };
				}
			} else if (node.type === 'SvelteElement' || node.type === 'HtmlTag') {
				result.set(candidate(node, site), NODE_PROBABLY_EXISTS);
			}

			j = direction === FORWARD ? j + 1 : j - 1;
		}

		current = path[i];

		if (!current) break;
		if (current.type === 'RegularElement' || current.type === 'SvelteElement') {
			return { siblings: result, boundary: 'parent' };
		}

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

			// Return to the call we came from. Other calls can have different siblings.
			const bound = site?.snippet === current;
			const outer = bound ? { ...search, match: { ...match, site: site.parent } } : search;
			const sites = bound ? [site.render] : current.metadata.sites;
			const single_site = bound || current.metadata.sites.size === 1;
			for (const render of sites) {
				const { siblings, boundary } = get_possible_element_siblings(render, outer, seen);
				add_to_map(siblings, result);
				if (
					single_site &&
					render.type === 'RenderTag' &&
					(same_fragment || boundary === 'parent')
				) {
					return { siblings: result, boundary };
				}
			}
		}

		if (!is_block(current)) break;

		if (current.type === 'EachBlock' && fragment === current.body) {
			// `{#each ...}<a /><b />{/each}` — `<b>` can be previous sibling of `<a />`
			add_to_map(get_possible_nested_siblings(current, search), result);
		}
	}

	return { siblings: result, boundary: null };
}

/**
 * @param {Compiler.AST.EachBlock | Compiler.AST.IfBlock | Compiler.AST.AwaitBlock | Compiler.AST.KeyBlock | Compiler.AST.SlotElement | Compiler.AST.RenderTag | Compiler.AST.Component} node
 * @param {SiblingSearch} search
 * @param {Set<Compiler.AST.SnippetBlock>} seen
 * @returns {Map<PossibleSibling, NodeExistsValue>}
 */
function get_possible_nested_siblings(node, search, seen = new Set()) {
	/** @type {Map<PossibleSibling, NodeExistsValue>} */
	const result = new Map();
	let exhaustive = node.type !== 'SlotElement';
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

		case 'RenderTag': {
			// The call can be skipped if any possible callee can render no elements.
			const local = search.match.in_not && node.metadata.resolved_snippets;
			exhaustive = !!local && node.expression.type === 'CallExpression';
			for (const snippet of local || node.metadata.snippets) {
				if (seen.has(snippet)) {
					exhaustive = false;
					continue;
				}
				const child = enter_snippet(search.match, node, snippet, seen);
				const nested = child.match === search.match ? search : { ...search, match: child.match };
				const nodes = loop_child(snippet.body.nodes, nested, child.seen);
				if (local) child.seen.delete(snippet);
				exhaustive &&= has_definite_elements(nodes);
				add_to_map(nodes, result);
			}
			break;
		}

		case 'Component':
			fragments.push(node.fragment, ...[...node.metadata.snippets].map((s) => s.body));
			break;
	}

	for (const fragment of fragments) {
		if (fragment == null) {
			exhaustive = false;
			continue;
		}

		const map = loop_child(fragment.nodes, search, seen);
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
 * @param {SiblingSearch} search
 * @param {Set<Compiler.AST.SnippetBlock>} seen
 */
function loop_child(children, search, seen) {
	const { direction, adjacent_only, match } = search;
	/** @type {Map<PossibleSibling, NodeExistsValue>} */
	const result = new Map();

	let i = direction === FORWARD ? 0 : children.length - 1;

	while (i >= 0 && i < children.length) {
		const child = children[i];

		if (
			child.type === 'RegularElement' ||
			child.type === 'SvelteElement' ||
			child.type === 'HtmlTag'
		) {
			const definite = child.type === 'RegularElement';
			result.set(
				candidate(child, match.site),
				definite ? NODE_DEFINITELY_EXISTS : NODE_PROBABLY_EXISTS
			);
			if (definite && adjacent_only) break;
		} else if (match.in_not && child.type === 'Component') {
			// A component can supply a global sibling even inside a block.
			result.set(child, NODE_PROBABLY_EXISTS);
		} else if (child.type === 'RenderTag' || is_block(child)) {
			const child_result = get_possible_nested_siblings(child, search, seen);
			add_to_map(child_result, result);
			const definite = has_definite_elements(child_result);
			if (
				match.in_not &&
				!definite &&
				(child.type === 'RenderTag' || child.type === 'SlotElement')
			) {
				result.set(child, NODE_PROBABLY_EXISTS);
			}
			if (adjacent_only && definite) break;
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
