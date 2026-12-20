/** @import { AST } from '#compiler' */
import { is_alternative, is_sibling, scope_targets, ROOTS, DESCENDANTS, OTHER } from '../../css.js';
import * as e from '../../../errors.js';

/** @typedef {ReturnType<typeof create_component_selectors>} ComponentSelectors */

/**
 * Resolve component names and validate wrapper selectors before matching them.
 * `&` is resolved later, once we know which parent selectors matched.
 * @param {AST.CSS.StyleSheet['content']} content
 * @param {AST.Component[]} all
 */
export function create_component_selectors(content, all) {
	/** @type {Map<string, AST.Component[]>} */
	const by_name = new Map();
	for (const component of all) {
		if (component.metadata.path.some((node) => node.type === 'SvelteHead')) continue;
		const group = by_name.get(component.name);
		if (group) group.push(component);
		else by_name.set(component.name, [component]);
	}

	let index = 0;
	// One budget for the entire analysis, including nested and sibling rules.
	const budget = { remaining: Math.max(1_000_000, content.styles.length * 10) };

	/**
	 * @param {AST.CSS.RelativeSelector} relative
	 * @param {string} name
	 */
	function prepare(relative, name) {
		const { metadata, selectors } = relative;
		if (metadata.component) return;
		metadata.component = { name, props: new Map(), has: [], instances: new Set(), budget, cost: 1 };
		const [first] = selectors;
		for (const selector of selectors) {
			if (collect(selector, metadata.component)) continue;
			if (selector.type === 'PseudoClassSelector' || selector.type === 'PseudoElementSelector') {
				const { start, styles } = content;
				const text = styles.slice(selector.start - start, selector.end - start);
				e.css_component_root_selector(selector, {
					selector: text,
					component: first.type === 'TypeSelector' ? first.name : '&'
				});
			}
		}
	}

	/**
	 * @param {AST.CSS.SimpleSelector} selector
	 * @param {NonNullable<AST.CSS.RelativeSelector['metadata']['component']>} component
	 * @returns {boolean} Whether this test belongs to the wrapper rather than a rendered root
	 */
	function collect(selector, component) {
		switch (selector.type) {
			case 'ClassSelector':
			case 'IdSelector':
			case 'AttributeSelector': {
				// Publish a match marker, never the prop value.
				const alias = `data-svelte-${index++}`;
				component.props.set(selector, alias);
				// Reserve both the marker-map entry and its generated attribute/predicate.
				component.cost += 64 + alias.length + selector.end - selector.start;
				return true;
			}
			case 'PseudoClassSelector':
				break;
			default:
				return false;
		}

		const name = selector.name.toLowerCase();
		const args = selector.args?.children;
		if (name === 'has' && args) {
			component.has.push(selector);
			return true;
		}
		if (args && (name === 'is' || name === 'where' || name === 'not')) {
			// A logical pseudo must test a single DOM node.
			let wrapper = false;
			let element = false;
			for (const arg of args) {
				element ||= arg.children.length !== 1;
				for (const s of arg.children[arg.children.length - 1].selectors) {
					if (collect(s, component)) wrapper = true;
					else element = true;
				}
			}
			if (wrapper && element) e.css_component_mixed_selector(selector, { name: selector.name });
			return wrapper;
		}
		if (/^(?:first|last|only|nth|nth-last)-of-type$/.test(name)) {
			e.css_component_invalid_pseudo_class(selector, { name: selector.name });
		}
		if (name === 'nth-child' || name === 'nth-last-child') {
			if (
				args &&
				(args.length !== 1 ||
					args[0].children.length !== 1 ||
					args[0].children[0].selectors.length !== 1)
			) {
				e.css_component_invalid_pseudo_class(selector, { name: `${selector.name}(... of ...)` });
			}
			return true;
		}
		return name === 'first-child' || name === 'last-child' || name === 'only-child';
	}

	return { all, by_name, prepare };
}

/**
 * Resolve the scope from left to right, after processing :is/:where arguments.
 * A grouped component is a new subject too, but can't be represented by a
 * single component name in the @scope prelude (e.g. `List :is(Item, Other)`).
 * @param {AST.CSS.ComplexSelector} selector
 */
export function analyze_scope(selector) {
	let targets = 0;
	let subject;
	let boundary;
	const chain = selector.children;
	for (let i = 0; i < chain.length; i++) {
		const relative = chain[i];
		const next = chain[i + 1];
		if (relative.metadata.component?.instances.size) {
			if (!is_sibling(next) && relative.selectors[0].type === 'TypeSelector') {
				subject = relative;
				boundary = undefined;
				if (relative.combinator?.name === '>') {
					const outer = chain[i - 1];
					if (outer?.metadata.component) {
						boundary =
							outer.selectors[0].type === 'NestingSelector' ? '&' : outer.metadata.component.name;
					} else if (
						!outer &&
						selector.metadata.rule?.metadata.parent_rule?.metadata.scope?.wrapper
					) {
						boundary = '&';
					}
				}
			}
			if (!next) targets = ROOTS;
			else if (next.combinator?.name === '>') targets = chain[i + 2] ? DESCENDANTS : ROOTS;
		} else {
			for (const s of relative.selectors) {
				if (!is_alternative(s)) continue;
				const inner = scope_targets(s.args.children);
				if (inner & (ROOTS | DESCENDANTS)) subject = boundary = undefined;
				targets |= next && (inner & ROOTS) !== 0 ? DESCENDANTS | (inner & OTHER) : inner;
			}
		}
	}
	if (targets & (ROOTS | DESCENDANTS)) selector.metadata.scope = { targets, subject, boundary };
}

/** @param {AST.CSS.Rule} rule */
export function analyze_rule_scope(rule) {
	const selectors = rule.prelude.children.filter((s) => s.metadata.used);
	if (!selectors.length) return;
	const flat = rule.block.children.every((child) => child.type === 'Declaration');
	// Nested selectors must stay relative to the wrapper, not its roots.
	const wrapper = !flat && selectors.every((s) => s.children.at(-1)?.metadata.component);
	const implicit_child =
		!!rule.metadata.parent_rule?.metadata.scope?.wrapper &&
		selectors.some((s) => s.children[0].combinator?.name === '>');
	const targets = implicit_child ? DESCENDANTS : scope_targets(selectors);
	if (wrapper || targets !== OTHER) {
		rule.metadata.scope = {
			wrapper,
			selectors,
			implicit_child,
			bounded: flat && targets === ROOTS,
			mixed: (targets & OTHER) !== 0
		};
	}
}
