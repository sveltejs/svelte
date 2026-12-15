/** @import { AST } from '#compiler' */
/** @import { State } from './index.js' */
/** @import MagicString from 'magic-string' */
import * as e from '../../../errors.js';
import { is_alternative, is_sibling } from '../../css.js';

/**
 * Share a scope between adjacent rules without moving rules across other
 * selectors, at-rules or nesting boundaries. Insert the braces after the walk
 * so we can extend a scope without rewriting already transformed CSS.
 * @param {State} state
 * @param {number} start
 * @param {number} end
 * @param {string} prelude
 */
function add_scope(state, start, end, prelude) {
	const previous = state.scopes.at(-1);
	if (
		previous &&
		previous.prelude === prelude &&
		previous.end <= start &&
		!state.code.original.slice(previous.end, start).trim()
	) {
		previous.end = end;
	} else {
		state.scopes.push({ start, end, prelude });
	}
}

// Only generated <g> elements are transparent. A <g> authored by the
// component is a real root, just like a <div> in HTML.
const generic = '[data-svelte-component]';
const wrappers = 'svelte-css-wrapper,[data-svelte-wrapper]';
const root = `:where(:not(${wrappers}))`;
// :scope supplies the attribute specificity of the wrapper. The type selector
// in :not supplies the remaining 0-0-1, including for SVG roots.
const typed_root = ':not(svelte-css-wrapper,:where([data-svelte-wrapper]))';
const limit = `to (:not(${wrappers})>*)`;

/**
 * When the selector continues past a root (e.g. Button > :hover strong),
 * limit the root selector itself rather than cutting off its descendants.
 */
const below_root = `:scope :not(${wrappers}) *`;
const unbounded_root = `:where(:not(${wrappers},${below_root}))`;
const unbounded_typed_root = `:not(svelte-css-wrapper,:where([data-svelte-wrapper],${below_root}))`;

/**
 * Inside @scope, `&` is shorthand for :where(:scope). Omit it when
 * :scope itself is the subject and supply the missing type specificity.
 * @param {boolean} typed
 * @param {boolean} bounded
 */
function root_suffix(typed, bounded) {
	if (typed) return ` ${bounded ? typed_root : unbounded_typed_root}`;
	return `& ${bounded ? root : unbounded_root}`;
}

/**
 * Join the filter after `Button >` to the root selector. A type selector
 * can't follow a pseudo-class directly, so `> button.foo` becomes
 * `:is(button).foo`. Leave any subsequent combinators alone.
 * @param {MagicString} code
 * @param {number} start
 * @param {AST.CSS.RelativeSelector} child
 * @param {string} suffix
 */
function filter_roots(code, start, child, suffix) {
	const first = child.selectors[0];
	if (first.type === 'TypeSelector') {
		if (first.name === '*' && first.namespace === undefined) {
			code.update(start, first.end, suffix);
		} else {
			code.update(start, first.start, suffix + ':is(');
			code.appendLeft(first.end, ')');
		}
	} else {
		code.update(start, first.start, suffix);
	}
}

const ROOTS = 1;
const DESCENDANTS = 2;
const OTHER = 4;

/**
 * Determine whether a selector list targets component roots, other elements,
 * or both (e.g. `Button, a` or `:is(Button, a)`). Only the first case can
 * use a scope limit without also cutting off the non-component selectors.
 * @param {AST.CSS.ComplexSelector[]} selectors
 * @returns {number}
 */
function scope_targets(selectors) {
	let targets = 0;
	for (const selector of selectors) {
		if (!selector.metadata.used) continue;
		let target = 0;
		for (let i = 0; i < selector.children.length; i++) {
			const relative = selector.children[i];
			const next = selector.children[i + 1];
			if (relative.metadata.component?.instances.size) {
				if (!next) target = ROOTS;
				else if (next.combinator?.name === '>')
					target = selector.children[i + 2] ? DESCENDANTS : ROOTS;
			} else {
				for (const s of relative.selectors) {
					if (is_alternative(s)) {
						const inner = scope_targets(s.args.children);
						target |= next && (inner & ROOTS) !== 0 ? DESCENDANTS | (inner & OTHER) : inner;
					}
				}
			}
		}
		targets |= target || OTHER;
	}
	return targets;
}

/**
 * Charge both reading transformed selectors and inserting copies of them. In
 * particular, nested lists can otherwise double an already-expanded parent
 * at every level. Check before inserting the copy, not after rendering CSS.
 * @param {State} state
 * @param {AST.CSS.Rule} rule
 * @param {number} length
 */
function use_selector_budget(state, rule, length) {
	state.selector_budget.remaining -= length;
	if (state.selector_budget.remaining < 0) {
		e.css_selector_expansion_limit(rule.prelude);
	}
}

/**
 * Inside @scope (&), & has zero specificity. For a single component
 * selector we can use :scope (and the type selector in typed_root).
 * Otherwise retain the specificity of the whole parent selector.
 * @param {AST.CSS.Rule} rule
 * @param {State} state
 * @param {boolean} [allow_scope]
 */
function scope_subject(rule, state, allow_scope = true) {
	const selectors = rule.prelude.children.filter((s) => s.metadata.used);
	if (selectors.length === 1) {
		const [first, second] = selectors[0].children;
		if (
			allow_scope &&
			!second &&
			first.metadata.component &&
			first.selectors.length === 1 &&
			first.selectors[0].type === 'TypeSelector'
		) {
			return ':scope';
		}
	}
	const subjects = selectors.map((s) => {
		const subject = state.code.slice(s.children[0].selectors[0].start, s.end);
		use_selector_budget(state, rule, subject.length);
		return subject;
	});
	return subjects.length === 1 ? subjects[0] : `:is(${subjects.join(',')})`;
}

/** @param {AST.CSS.Rule} rule */
function needs_nested_declarations(rule) {
	return (
		rule.prelude.children.some((c) => c.children.at(-1)?.metadata.component) &&
		rule.prelude.children.every((c) => !c.metadata.used || c.children.at(-1)?.metadata.component) &&
		rule.block.children.some((child) => child.type !== 'Declaration')
	);
}

/**
 * @param {AST.CSS.Block} node
 * @param {AST.CSS.Rule} rule
 * @param {State} state
 */
export function scope_declarations(node, rule, state) {
	// Leave nested selectors relative to the wrapper, not its children.
	for (let i = 0; i < node.children.length; i++) {
		const child = node.children[i];
		if (child.type !== 'Declaration') continue;
		while (node.children[i + 1]?.type === 'Declaration') i++;
		let end = node.children[i].end;
		if (state.code.original[end] === ';') end++;
		const subject = scope_subject(rule, state);
		use_selector_budget(state, rule, subject.length);
		state.code.prependRight(child.start, subject + root_suffix(subject === ':scope', true) + '{');
		state.code.appendLeft(end, '}');
		add_scope(state, child.start, end, `@scope (&) ${limit}`);
	}
}

/**
 * When entering a nested @scope the meaning of & changes. Either include
 * the leading combinator in the scope start or substitute the parent selector.
 * @param {AST.CSS.Rule} node
 * @param {AST.CSS.Rule} parent
 * @param {boolean} implicit_child
 * @param {State} state
 */
function nested_scope(node, parent, implicit_child, state) {
	const selectors = node.prelude.children.filter((c) => c.metadata.used);
	const [first, second] = selectors[0].children;
	const nesting = first.selectors[0].type === 'NestingSelector';
	const target =
		nesting && first.selectors.length === 1 && second?.metadata.component?.instances.size
			? second
			: first;
	if (!implicit_child && selectors.length === 1 && target.combinator) {
		state.code.remove(first.start, target.selectors[0].start);
		return { start: `&${target.combinator.name}${generic}`, typed: false };
	}
	if (!implicit_child && !nesting) return;

	const subject = scope_subject(parent, state);
	const typed = subject === ':scope';
	for (const selector of selectors) {
		const relative = selector.children[0];
		const nesting = relative.selectors[0];
		if (implicit_child && relative.combinator?.name === '>') {
			use_selector_budget(state, node, subject.length);
			filter_roots(state.code, relative.start, relative, subject + root_suffix(typed, false));
		} else if (nesting.type === 'NestingSelector') {
			use_selector_budget(state, node, subject.length);
			state.code.update(nesting.start, nesting.end, subject);
		}
	}
	return { start: '&', typed };
}

/**
 * @param {AST.CSS.Rule} node
 * @param {State} state
 * @param {(state: State) => void} next
 */
export function scope_rule(node, state, next) {
	// When a rule contains nested selectors we keep the wrapper as their
	// parent, scoping only the declarations inside it (including at-rules).
	const wrapper_rule = needs_nested_declarations(node) ? node : undefined;
	const { children } = node.prelude;
	const parent = node.metadata.parent_rule;
	const implicit_child =
		!!state.wrapper_rule && children.some((c) => c.children[0].combinator?.name === '>');
	const targets = implicit_child ? DESCENDANTS : scope_targets(children);
	if (wrapper_rule || targets === OTHER || !targets) {
		next(
			wrapper_rule || state.wrapper_rule || state.roots
				? { ...state, wrapper_rule, roots: undefined, subject: undefined }
				: state
		);
		return;
	}

	const bounded =
		targets === ROOTS && node.block.children.every((child) => child.type === 'Declaration');

	// `List > Item` requires the Item wrapper to be reachable from List
	// through generated wrappers only, with no intervening real elements.
	const chain = children.length === 1 ? children[0].children : [];
	const index = chain.findLastIndex(
		(s, i) =>
			s.metadata.component?.instances.size &&
			!is_sibling(chain[i + 1]) &&
			s.selectors[0].type === 'TypeSelector'
	);
	const inner = chain[index];
	const outer = chain[index - 1];
	const direct =
		inner?.combinator?.name === '>' && (outer?.metadata.component || (implicit_child && !outer));
	let outer_scope;
	let nested;
	if (direct && inner.metadata.component) {
		if (outer?.selectors[0].type === 'TypeSelector' && outer.metadata.component) {
			outer_scope = `[data-svelte-component="${state.hash}:${outer.metadata.component.name}"]`;
		} else if (parent) {
			outer_scope = '&';
			const subject = scope_subject(parent, state, false);
			use_selector_budget(state, node, subject.length);
			if (implicit_child) state.code.update(node.start, inner.selectors[0].start, `${subject} `);
			else if (outer) state.code.update(outer.start, outer.selectors[0].end, subject);
		}
	} else if (parent) {
		nested = nested_scope(node, parent, implicit_child, state);
	}

	// For a single component type, put its id in the scope prelude once.
	const mixed = (targets & OTHER) !== 0;
	const subject = nested || mixed ? undefined : inner;
	let start = nested?.start ?? (mixed ? `:root,${generic}` : generic);
	if (subject?.metadata.component) {
		start = `[data-svelte-component="${state.hash}:${subject.metadata.component.name}"]`;
	}
	if (outer_scope) start = `:scope ${start}:not(${below_root})`;
	const roots = root_suffix(nested?.typed ?? !!subject, bounded);
	next({ ...state, wrapper_rule, subject, roots });
	add_scope(state, node.start, node.end, `@scope (${start})${bounded ? ` ${limit}` : ''}`);
	if (outer_scope) add_scope(state, node.start, node.end, `@scope (${outer_scope})`);
}

/**
 * @param {AST.CSS.ComplexSelector} node
 * @param {number} i
 * @param {State} state
 * @param {AST.CSS.Node[]} path
 */
export function transform_component_selector(node, i, state, path) {
	const relative = node.children[i];
	const next = node.children[i + 1];
	const component = relative.metadata.component;
	if (!component?.instances.size) {
		// :is(Button, Link) already selects the roots of both components.
		if (next?.combinator?.name === '>') {
			const [group] = relative.selectors;
			if (is_alternative(group) && scope_targets(group.args.children) === ROOTS) {
				filter_roots(state.code, relative.end, next, '');
			}
		}
		return false;
	}
	const { code, hash, subject, roots } = state;
	const suffix = subject && subject !== relative ? ` ${root}` : (roots ?? '>*');
	const type = relative.selectors[0];
	const marker = `[data-svelte-component="${hash}:${component.name}"]`;
	if (type.type === 'TypeSelector') {
		code.update(
			type.start,
			type.end,
			subject === relative ? ':scope' : `:is(svelte-css-wrapper,g)${marker}`
		);
	}
	for (const [selector, alias] of component.props) {
		code.update(selector.start, selector.end, `[${alias}]`);
	}
	for (const pseudo of component.has) {
		for (const arg of pseudo.args?.children ?? []) {
			if (!arg.metadata.used) continue;
			const first = arg.children[0];
			if (first.combinator?.name !== '>') continue;
			// :has is relative to the wrapper, but :scope refers to the
			// enclosing @scope (which may belong to a sibling component).
			const anchor = subject === relative ? ':scope' : marker;
			const below = `${anchor} :not(${wrappers}) *`;
			if (node.metadata.rule) use_selector_budget(state, node.metadata.rule, below.length);
			if (first.metadata.component || scope_targets([arg]) === ROOTS) {
				code.update(first.start, first.selectors[0].start, `:where(:not(${below}))`);
			} else {
				filter_roots(code, first.start, first, `:where(:not(${wrappers},${below}))`);
			}
		}
	}
	if (next?.combinator?.name === '>') {
		if (next.metadata.component?.instances.size) {
			code.update(relative.end, next.selectors[0].start, ' ');
		} else {
			filter_roots(code, relative.end, next, suffix);
		}
	} else if (
		!next &&
		!path.some((p) => p.type === 'PseudoClassSelector' && p.name === 'has') &&
		!state.wrapper_rule
	) {
		code.appendLeft(relative.end, suffix);
	}
	return true;
}
