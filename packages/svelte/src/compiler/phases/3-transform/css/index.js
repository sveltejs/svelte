/** @import { Visitors } from 'zimmerframe' */
/** @import { AST, ValidatedCompileOptions } from '#compiler' */
/** @import { ComponentAnalysis } from '../../types.js' */
import MagicString from 'magic-string';
import * as e from '../../../errors.js';
import { walk } from 'zimmerframe';
import {
	first_root_pseudo,
	is_logical_pseudo,
	is_sibling,
	is_keyframes_node,
	regex_css_name_boundary,
	remove_css_prefix
} from '../../css.js';
import { merge_with_preprocessor_map } from '../../../utils/mapped_code.js';
import { dev, scoped_component_styles } from '../../../state.js';

/**
 * @typedef {{
 *   code: MagicString;
 *   hash: string;
 *   minify: boolean;
 *   roots?: string;
 *   subject?: AST.CSS.RelativeSelector;
 *   scopes: { start: number; end: number; prelude: string }[];
 *   selector_budget: { remaining: number };
 *   selector: string;
 *   keyframes: string[];
 *   specificity: {
 *     bumped: boolean
 *   }
 * }} State
 */

/**
 *
 * @param {string} source
 * @param {ComponentAnalysis} analysis
 * @param {ValidatedCompileOptions} options
 */
export function render_stylesheet(source, analysis, options) {
	const code = new MagicString(source);
	const ast = /** @type {AST.CSS.StyleSheet} */ (analysis.css.ast);

	/** @type {State} */
	const state = {
		code,
		scopes: [],
		// Share the budget across nested visitor states. Selector rewrites must not
		// amplify a small stylesheet into unbounded compiler work or output.
		selector_budget: { remaining: Math.max(1_000_000, (ast.content.end - ast.content.start) * 10) },
		hash: analysis.css.hash,
		minify: analysis.inject_styles && !options.dev,
		selector: `.${analysis.css.hash}`,
		keyframes: analysis.css.keyframes,
		specificity: {
			bumped: false
		}
	};

	walk(/** @type {AST.CSS.Node} */ (ast), state, visitors);

	for (const { start, end, prelude } of state.scopes) {
		code.prependRight(start, `${prelude}{`);
		code.appendLeft(end, '}');
	}

	code.remove(0, ast.content.start);
	code.remove(/** @type {number} */ (ast.content.end), source.length);
	if (state.minify) {
		remove_preceding_whitespace(ast.content.end, state);
	}

	const css = {
		code: code.toString(),
		map: code.generateMap({
			// include source content; makes it easier/more robust looking up the source map code
			includeContent: true,
			// generateMap takes care of calculating source relative to file
			source: options.filename,
			file: options.cssOutputFilename || options.filename
		}),
		hasGlobal: analysis.css.has_global
	};

	merge_with_preprocessor_map(css, options, css.map.sources[0]);

	if (dev && analysis.inject_styles && css.code) {
		css.code += `\n/*# sourceMappingURL=${css.map.toUrl()} */`;
	}

	return css;
}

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
const wrappers = 'svelte-css-wrapper,[data-svelte-wrapper]';
const root = `:where(:not(${wrappers}))`;
// :scope supplies the attribute specificity of the wrapper. The type selector
// in :not supplies the remaining 0-0-1, including for SVG roots.
const typed_root = ':not(svelte-css-wrapper,:where([data-svelte-wrapper]))';
const limit = `to (:not(${wrappers})>*)`;

/**
 * When the selector continues past a root (e.g. Button:hover strong),
 * limit the root selector itself rather than cutting off its descendants.
 */
const below_root = `:scope :not(${wrappers}) *`;
const unbounded_root = `:where(:not(${wrappers},${below_root}))`;
const unbounded_typed_root = `:not(svelte-css-wrapper,:where([data-svelte-wrapper],${below_root}))`;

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
				else if (!is_sibling(next) && first_root_pseudo(relative)) target = DESCENDANTS;
				else if (next.combinator?.name === '>')
					target = selector.children[i + 2] ? DESCENDANTS : ROOTS;
			} else {
				for (const s of relative.selectors) {
					if (
						s.type === 'PseudoClassSelector' &&
						(s.name === 'is' || s.name === 'where') &&
						s.args
					) {
						const inner = scope_targets(s.args.children);
						target |= next && inner & ROOTS ? DESCENDANTS | (inner & OTHER) : inner;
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
		const subject = state.code.slice(first.selectors[0].start, selectors[0].end);
		use_selector_budget(state, rule, subject.length);
		return subject;
	}
	const subjects = selectors.map((s) => {
		const subject = state.code.slice(s.children[0].selectors[0].start, s.end);
		use_selector_budget(state, rule, subject.length);
		return subject;
	});
	return `:is(${subjects.join(',')})`;
}

/**
 * @param {AST.CSS.SimpleSelector} selector
 * @param {Map<AST.CSS.SimpleSelector, string>} props
 * @param {string} source
 * @returns {string}
 */
function render_wrapper_selector(selector, props, source) {
	if (selector.type === 'PseudoClassSelector' && is_logical_pseudo(selector) && selector.args) {
		const args = selector.args.children.map((c) =>
			c.children[0].selectors.map((s) => render_wrapper_selector(s, props, source)).join('')
		);
		return `:${selector.name}(${args.join(',')})`;
	}
	const alias = props.get(selector);
	return alias ? `[${alias}]` : source.slice(selector.start, selector.end);
}

/** @param {AST.CSS.Rule} rule */
function needs_nested_declarations(rule) {
	return (
		rule.prelude.children.some((c) => c.children.at(-1)?.metadata.component) &&
		rule.prelude.children.every((c) => {
			const last = c.children.at(-1);
			return !c.metadata.used || (last?.metadata.component && !first_root_pseudo(last));
		}) &&
		rule.block.children.some((child) => child.type !== 'Declaration')
	);
}

/** @type {Visitors<AST.CSS.Node, State>} */
const visitors = {
	_: (node, context) => {
		context.state.code.addSourcemapLocation(node.start);
		context.state.code.addSourcemapLocation(node.end);
		context.next();
	},
	Atrule(node, { state, next, path }) {
		if (is_keyframes_node(node)) {
			let start = node.start + node.name.length + 1;
			while (state.code.original[start] === ' ') start += 1;
			let end = start;
			while (state.code.original[end] !== '{' && state.code.original[end] !== ' ') end += 1;

			if (node.prelude.startsWith('-global-')) {
				state.code.remove(start, start + 8);
			} else if (!is_in_global_block(path)) {
				state.code.prependRight(start, `${state.hash}-`);
			}

			return; // don't transform anything within
		}

		next();
	},
	Block(node, { state, path, next }) {
		const rule = path.findLast((n) => n.type === 'Rule');
		if (rule && needs_nested_declarations(rule)) {
			// Leave nested selectors relative to the wrapper, not its children.
			for (let i = 0; i < node.children.length; i++) {
				const child = node.children[i];
				if (child.type !== 'Declaration') continue;
				while (node.children[i + 1]?.type === 'Declaration') i++;
				let end = node.children[i].end;
				if (state.code.original[end] === ';') end++;
				const subject = scope_subject(rule, state);
				use_selector_budget(state, rule, subject.length);
				state.code.prependRight(
					child.start,
					subject === ':scope' ? `:scope ${typed_root}{` : `${subject}& ${root}{`
				);
				state.code.appendLeft(end, '}');
				add_scope(state, child.start, end, `@scope (&) ${limit}`);
			}
		}
		next();
	},
	Declaration(node, { state }) {
		const property = node.property && remove_css_prefix(node.property.toLowerCase());
		if (property === 'animation' || property === 'animation-name') {
			const source = state.code.original;
			let index = node.start + node.property.length + 1;
			let name = '';

			while (index < source.length) {
				const character = source[index];

				if (character === '\\') {
					// an escaped character, e.g. the `!` in `a\!b`, is part of the name
					name += source.slice(index, index + 2);
					index += 2;
					continue;
				}

				if (character === '"' || character === "'") {
					// a string can contain characters that would otherwise be boundaries
					let end = index + 1;
					while (end < source.length && source[end] !== character) {
						end += source[end] === '\\' ? 2 : 1;
					}

					name += source.slice(index, end + 1);
					index = end + 1;
					continue;
				}

				const comment = character === '/' && source[index + 1] === '*';

				if (comment || character === '!' || regex_css_name_boundary.test(character)) {
					if (state.keyframes.includes(name)) {
						state.code.prependRight(index - name.length, `${state.hash}-`);
					}

					// a `!` at this point can only be the start of `!important`,
					// which ends the value, so there are no more names to find
					if (character === ';' || character === '}' || character === '!') {
						break;
					}

					name = '';

					if (comment) {
						const end = source.indexOf('*/', index + 2);
						if (end === -1) break;

						index = end + 2;
						continue;
					}
				} else {
					name += character;
				}

				index++;
			}
		} else if (state.minify) {
			remove_preceding_whitespace(node.start, state);

			// Don't minify whitespace in custom properties, since some browsers (Chromium < 99)
			// treat --foo: ; and --foo:; differently
			if (!node.property.startsWith('--')) {
				let start = node.start + node.property.length + 1;
				let end = start;
				while (/\s/.test(state.code.original[end])) end++;
				if (end > start) state.code.remove(start, end);
			}
		}
	},
	Rule(node, { state, next, visit, path }) {
		if (state.minify) {
			remove_preceding_whitespace(node.start, state);
			remove_preceding_whitespace(node.block.end - 1, state);
		}

		// keep empty rules in dev, because it's convenient to
		// see them in devtools
		if (!dev && is_empty(node, is_in_global_block(path))) {
			if (state.minify) {
				state.code.remove(node.start, node.end);
			} else {
				state.code.prependRight(node.start, '/* (empty) ');
				state.code.appendLeft(node.end, '*/');
				escape_comment_close(node, state.code);
			}

			return;
		}

		if (!is_used(node) && !is_in_global_block(path)) {
			if (state.minify) {
				state.code.remove(node.start, node.end);
			} else {
				state.code.prependRight(node.start, '/* (unused) ');
				state.code.appendLeft(node.end, '*/');
				escape_comment_close(node, state.code);
			}

			return;
		}

		if (node.metadata.is_global_block) {
			const selector = node.prelude.children[0];

			if (
				node.prelude.children.length === 1 &&
				selector.children.length === 1 &&
				selector.children[0].selectors.length === 1
			) {
				// `:global {...}`
				if (state.minify) {
					state.code.remove(node.start, node.block.start + 1);
					state.code.remove(node.block.end - 1, node.end);
				} else {
					state.code.prependRight(node.start, '/* ');
					state.code.appendLeft(node.block.start + 1, '*/');
					escape_comment_close({ start: node.start, end: node.block.start + 1 }, state.code);

					state.code.prependRight(node.block.end - 1, '/*');
					state.code.appendLeft(node.block.end, '*/');
				}

				// don't recurse into selectors but visit the body
				visit(node.block);
				return;
			}
		}

		if (!scoped_component_styles) {
			next();
			return;
		}

		// `Button { > strong {} }` has an implicit `&` before the combinator.
		const parent = node.metadata.parent_rule;
		const implicit_child =
			parent &&
			needs_nested_declarations(parent) &&
			node.prelude.children.some((c) => c.children[0].combinator?.name === '>');
		const targets = implicit_child ? DESCENDANTS : scope_targets(node.prelude.children);
		if (!(targets & (ROOTS | DESCENDANTS)) || needs_nested_declarations(node)) {
			next(state.roots ? { ...state, roots: undefined, subject: undefined } : state);
			return;
		}

		// In @scope, & is shorthand for :where(:scope). Anchor the match
		// to the current instance, not one of its nested wrappers.
		let start = '[data-svelte-component]';
		if (targets & OTHER) start = `:root,${start}`;
		const bounded =
			targets === ROOTS && node.block.children.every((child) => child.type === 'Declaration');

		// `List > Item` requires the Item wrapper to be reachable from List
		// through generated wrappers only, with no intervening real elements.
		const chain = node.prelude.children.length === 1 ? node.prelude.children[0].children : [];
		const index = chain.findLastIndex(
			(s, i) =>
				s.metadata.component?.instances.size &&
				!is_sibling(chain[i + 1]) &&
				s.selectors[0].type === 'TypeSelector'
		);
		const inner = chain[index];
		const outer = chain[index - 1];
		const direct =
			inner?.combinator?.name === '>' &&
			((outer?.metadata.component && !first_root_pseudo(outer)) || (implicit_child && !outer));
		let outer_scope;
		let simple_parent = false;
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
		} else if (node.metadata.parent_rule) {
			const selectors = node.prelude.children.filter((c) => c.metadata.used);
			const [first, second] = selectors[0].children;
			if (implicit_child || first.selectors[0].type === 'NestingSelector') {
				start = '&';
				if (
					!implicit_child &&
					second?.metadata.component?.instances.size &&
					first.selectors.length === 1 &&
					selectors.length === 1
				) {
					start += `${second.combinator?.name}[data-svelte-component]`;
					state.code.remove(first.start, second.selectors[0].start);
				} else {
					const subject = scope_subject(node.metadata.parent_rule, state);
					simple_parent = subject === ':scope';
					for (const selector of selectors) {
						const relative = selector.children[0];
						const nesting = relative.selectors[0];
						if (implicit_child && relative.combinator?.name === '>') {
							const roots = simple_parent ? ` ${unbounded_typed_root}` : `& ${unbounded_root}`;
							use_selector_budget(state, node, subject.length);
							filter_roots(state.code, relative.start, relative, subject + roots);
						} else if (nesting.type === 'NestingSelector') {
							use_selector_budget(state, node, subject.length);
							state.code.update(nesting.start, nesting.end, subject);
						}
					}
				}
			} else if (first.combinator && selectors.length === 1) {
				start = `&${first.combinator.name}${start}`;
				state.code.remove(first.start, first.selectors[0].start);
			}
		}
		// For a single component type, put the component id in the scope
		// prelude once rather than repeating it in every rule.
		const subject = start === '[data-svelte-component]' ? inner : undefined;
		if (subject?.metadata.component) {
			start = `[data-svelte-component="${state.hash}:${subject.metadata.component.name}"]`;
		}
		if (outer_scope) start = `:scope ${start}:not(${below_root})`;
		const roots =
			subject || simple_parent
				? ` ${bounded ? typed_root : unbounded_typed_root}`
				: `& ${bounded ? root : unbounded_root}`;
		next({ ...state, subject, roots });
		add_scope(state, node.start, node.end, `@scope (${start})${bounded ? ` ${limit}` : ''}`);
		if (outer_scope) add_scope(state, node.start, node.end, `@scope (${outer_scope})`);
	},
	SelectorList(node, { state, next, path }) {
		const parent = path.at(-1);

		// Only add comments if we're not inside a complex selector that itself is unused or a global block
		if (
			(!is_in_global_block(path) ||
				(node.children.length > 1 && parent?.type === 'Rule' && parent.metadata.is_global_block)) &&
			!path.find((n) => n.type === 'ComplexSelector' && !n.metadata.used)
		) {
			const children = node.children;
			let pruning = false;
			let prune_start = children[0].start;
			let last = prune_start;
			let has_previous_used = false;

			for (let i = 0; i < children.length; i += 1) {
				const selector = children[i];

				if (selector.metadata.used === pruning) {
					if (pruning) {
						const i = find_comma(state.code.original, last);

						if (state.minify) {
							state.code.remove(prune_start, has_previous_used ? i : i + 1);
						} else {
							const end = has_previous_used ? i : i + 1;
							state.code.appendRight(end, '*/');
							escape_comment_close({ start: prune_start, end }, state.code);
						}
					} else {
						prune_start = selector.start;

						if (i === 0) {
							if (!state.minify) {
								state.code.prependRight(selector.start, '/* (unused) ');
							}
						} else {
							if (state.minify) {
								prune_start = last;
							} else {
								state.code.overwrite(last, selector.start, ` /* (unused) `);
							}
						}
					}

					pruning = !pruning;
				}

				if (!pruning && selector.metadata.used) {
					has_previous_used = true;
				}

				last = selector.end;
			}

			if (pruning) {
				if (state.minify) {
					state.code.remove(prune_start, last);
				} else {
					state.code.appendLeft(last, '*/');
					escape_comment_close({ start: prune_start, end: last }, state.code);
				}
			}
		}

		// if we're in a `:is(...)` or whatever, keep existing specificity bump state
		let specificity = state.specificity;

		// if this selector list belongs to a rule, require a specificity bump for the
		// first scoped selector but only if we're at the top level
		if (parent?.type === 'Rule') {
			specificity = { bumped: false };

			/** @type {AST.CSS.Rule | null} */
			let rule = parent.metadata.parent_rule;

			while (rule) {
				if (rule.metadata.has_local_selectors) {
					specificity = { bumped: true };
					break;
				}
				rule = rule.metadata.parent_rule;
			}
		}

		next({ ...state, specificity });
	},
	ComplexSelector(node, context) {
		const before_bumped = context.state.specificity.bumped;

		for (let i = 0; i < node.children.length; i++) {
			const relative_selector = node.children[i];
			const next = node.children[i + 1];
			const component = relative_selector.metadata.component;
			if (component && component.instances.size) {
				const { code, hash, subject, roots } = context.state;
				const suffix = subject && subject !== relative_selector ? ` ${root}` : (roots ?? '>*');
				const pseudo = first_root_pseudo(relative_selector);
				for (const selector of relative_selector.selectors) {
					let replacement;
					if (selector.type === 'TypeSelector') {
						replacement =
							subject === relative_selector
								? ':scope'
								: `:is(svelte-css-wrapper,g)[data-svelte-component="${hash}:${component.name}"]`;
					} else if (component.wrapper.has(selector)) {
						replacement = render_wrapper_selector(selector, component.props, code.original);
					} else {
						continue;
					}

					// Props match the wrapper even when written after a pseudo-class,
					// e.g. Thing:disabled.big and Thing.big:disabled are equivalent.
					if (pseudo && selector.start > pseudo.start) {
						code.remove(selector.start, selector.end);
						code.appendLeft(pseudo.start, replacement);
					} else {
						code.update(selector.start, selector.end, replacement);
					}
				}
				if (pseudo && is_sibling(next)) {
					// The sibling is next to the wrapper, not its rendered roots.
					code.prependRight(pseudo.start, ':has(>*');
					code.appendLeft(relative_selector.end, ')');
				} else if (pseudo) {
					code.prependRight(pseudo.start, suffix);
				} else if (next?.combinator?.name === '>') {
					if (next.metadata.component?.instances.size) {
						code.update(relative_selector.end, next.selectors[0].start, ' ');
					} else {
						filter_roots(code, relative_selector.end, next, suffix);
					}
				} else if (
					!next &&
					!context.path.some((p) => p.type === 'PseudoClassSelector' && p.name === 'has') &&
					(!node.metadata.rule || !needs_nested_declarations(node.metadata.rule))
				) {
					code.appendLeft(relative_selector.end, suffix);
				}
				continue;
			}
			// :is(Button, Link) already selects the roots of both components.
			if (next?.combinator?.name === '>' && scoped_component_styles) {
				const [group] = relative_selector.selectors;
				if (
					group.type === 'PseudoClassSelector' &&
					(group.name === 'is' || group.name === 'where') &&
					group.args &&
					scope_targets(group.args.children) === ROOTS
				) {
					filter_roots(context.state.code, relative_selector.end, next, '');
				}
			}
			if (relative_selector.metadata.is_global) {
				const global = /** @type {AST.CSS.PseudoClassSelector} */ (relative_selector.selectors[0]);
				remove_global_pseudo_class(global, relative_selector.combinator, context.state);

				const parent_rule = node.metadata.rule?.metadata.parent_rule;
				if (parent_rule && global.args === null) {
					if (relative_selector.combinator === null) {
						// div { :global.x { ... } } becomes div { &.x { ... } }
						context.state.code.prependRight(global.start, '&');
					}

					// In case of multiple :global selectors in a selector list we gotta delete the comma, too, but only if
					// the next selector is used; if it's unused then the comma deletion happens as part of removal of that next selector
					if (
						parent_rule.prelude.children.length > 1 &&
						node.children.length === node.children.findIndex((s) => s === relative_selector) - 1
					) {
						const next_selector = parent_rule.prelude.children.find((s) => s.start > global.end);
						if (next_selector && next_selector.metadata.used) {
							context.state.code.update(global.end, next_selector.start, '');
						}
					}
				}
				continue;
			} else {
				// for any :global() or :global at the middle of compound selector
				for (const selector of relative_selector.selectors) {
					if (selector.type === 'PseudoClassSelector' && selector.name === 'global') {
						remove_global_pseudo_class(selector, null, context.state);
					}
				}
			}

			if (relative_selector.metadata.scoped) {
				if (relative_selector.selectors.length === 1) {
					// skip standalone :is/:where/& selectors
					const selector = relative_selector.selectors[0];
					if (
						selector.type === 'PseudoClassSelector' &&
						(selector.name === 'is' || selector.name === 'where')
					) {
						continue;
					}
				}

				if (relative_selector.selectors.some((s) => s.type === 'NestingSelector')) {
					continue;
				}

				// for the first occurrence, we use a classname selector, so that every
				// encapsulated selector gets a +0-1-0 specificity bump. thereafter,
				// we use a `:where` selector, which does not affect specificity
				let modifier = context.state.selector;
				if (context.state.specificity.bumped) modifier = `:where(${modifier})`;

				context.state.specificity.bumped = true;

				let i = relative_selector.selectors.length;
				while (i--) {
					const selector = relative_selector.selectors[i];

					if (
						selector.type === 'PseudoElementSelector' ||
						selector.type === 'PseudoClassSelector'
					) {
						if (selector.name !== 'root' && selector.name !== 'host') {
							if (i === 0) context.state.code.prependRight(selector.start, modifier);
						}
						continue;
					}

					if (
						selector.type === 'TypeSelector' &&
						selector.name === '*' &&
						selector.namespace === undefined
					) {
						context.state.code.update(selector.start, selector.end, modifier);
					} else {
						context.state.code.appendLeft(selector.end, modifier);
					}

					break;
				}
			}
		}

		context.next();

		context.state.specificity.bumped = before_bumped;
	},
	PseudoClassSelector(node, context) {
		if (node.name === 'is' || node.name === 'where' || node.name === 'has' || node.name === 'not') {
			context.next();
		}
	},
	PseudoElementSelector() {
		// Functional pseudo-element arguments are not scoped as selectors.
	}
};

/**
 * @param {Array<AST.CSS.Node>} path
 */
function is_in_global_block(path) {
	return path.some((node) => node.type === 'Rule' && node.metadata.is_global_block);
}

/**
 * @param {AST.CSS.PseudoClassSelector} selector
 * @param {AST.CSS.Combinator | null} combinator
 * @param {State} state
 */
function remove_global_pseudo_class(selector, combinator, state) {
	if (selector.args === null) {
		let start = selector.start;
		if (combinator?.name === ' ') {
			// div :global.x becomes div.x
			while (/\s/.test(state.code.original[start - 1])) start--;
		}

		// update(...), not remove(...) because there could be a closing unused comment at the end
		state.code.update(start, selector.start + ':global'.length, '');
	} else {
		// Preserve any closing unused comment at the end of the selector
		state.code
			.remove(selector.start, selector.start + ':global('.length)
			.update(selector.end - 1, selector.end, '');
	}
}

/**
 * Walk backwards until we find a non-whitespace character
 * @param {number} end
 * @param {State} state
 */
function remove_preceding_whitespace(end, state) {
	let start = end;
	while (/\s/.test(state.code.original[start - 1])) start--;
	if (start < end) state.code.remove(start, end);
}

/**
 *  @param {AST.CSS.Rule} rule
 * @param {boolean} is_in_global_block
 */
function is_empty(rule, is_in_global_block) {
	if (rule.metadata.is_global_block) {
		return rule.block.children.length === 0;
	}

	for (const child of rule.block.children) {
		if (child.type === 'Declaration') {
			return false;
		}

		if (child.type === 'Rule') {
			if ((is_used(child) || is_in_global_block) && !is_empty(child, is_in_global_block)) {
				return false;
			}
		}

		if (child.type === 'Atrule') {
			if (child.block === null || child.block.children.length > 0) return false;
		}
	}

	return true;
}

/** @param {AST.CSS.Rule} rule */
function is_used(rule) {
	return rule.prelude.children.some((selector) => selector.metadata.used);
}

/**
 * Finds the comma between two selectors in a list. It skips comments like
 * the parser does, because they can contain commas too
 * @param {string} css
 * @param {number} start the end of the previous selector
 */
function find_comma(css, start) {
	let i = start;

	while (css[i] !== ',') {
		if (css.startsWith('/*', i)) {
			i = css.indexOf('*/', i + 2) + 2;
		} else {
			i++;
		}
	}

	return i;
}

/**
 * Escape all comment terminators in text that will be wrapped in a generated comment.
 * CSS strings and escapes have no meaning inside that comment.
 * @param {{ start: number; end: number }} node
 * @param {MagicString} code
 */
function escape_comment_close(node, code) {
	for (let i = node.start; i < node.end - 1; i++) {
		if (code.original[i] === '*' && code.original[i + 1] === '/') {
			code.prependRight(++i, '\\');
		}
	}
}
