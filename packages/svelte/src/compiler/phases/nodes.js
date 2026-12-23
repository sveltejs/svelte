/** @import { Expression, MemberExpression, PrivateIdentifier, PropertyDefinition, SourceLocation } from 'estree' */
/** @import { StateFields } from './types.js' */
/** @import { AST, Binding } from '#compiler' */
/** @import { Scope } from './scope.js' */
import * as b from '#compiler/builders';
import * as e from '../errors.js';

/**
 * All nodes that can appear elsewhere than the top level, have attributes and can contain children
 */
const element_nodes = [
	'SvelteElement',
	'RegularElement',
	'SvelteFragment',
	'Component',
	'SvelteComponent',
	'SvelteSelf',
	'SlotElement'
];

/**
 * Returns true for all nodes that can appear elsewhere than the top level, have attributes and can contain children
 * @param {AST.SvelteNode} node
 * @returns {node is AST.Component | AST.RegularElement | AST.SlotElement | AST.SvelteComponent | AST.SvelteElement | AST.SvelteFragment | AST.SvelteSelf}
 */
export function is_element_node(node) {
	return element_nodes.includes(node.type);
}

/**
 * Returns true for all component-like nodes
 * @param {AST.SvelteNode} node
 * @returns {node is AST.Component |  AST.SvelteComponent | AST.SvelteSelf}
 */
export function is_component_node(node) {
	return ['Component', 'SvelteComponent', 'SvelteSelf'].includes(node.type);
}

/**
 * @param {AST.RegularElement | AST.SvelteElement} node
 * @returns {boolean}
 */
export function is_custom_element_node(node) {
	return (
		node.type === 'RegularElement' &&
		(node.name.includes('-') ||
			node.attributes.some((attr) => attr.type === 'Attribute' && attr.name === 'is'))
	);
}

/**
 * A nullable `pending` attribute lets the server fall back to the boundary's children.
 * @param {AST.SvelteBoundary} node
 * @param {Scope} scope
 */
export function get_boundary_pending(node, scope) {
	const pending_attribute = /** @type {AST.Attribute | undefined} */ (
		node.attributes.find((node) => node.type === 'Attribute' && node.name === 'pending')
	);
	const pending_snippet = /** @type {AST.SnippetBlock | undefined} */ (
		node.fragment.nodes.find(
			(node) => node.type === 'SnippetBlock' && node.expression.name === 'pending'
		)
	);

	// The server only generates a fallback for an unquoted pending expression.
	const value = pending_attribute?.value;
	const expression = typeof value === 'object' && !Array.isArray(value) ? value.expression : null;
	const dynamic = !pending_snippet && expression !== null && !scope.evaluate(expression).is_defined;

	// Evaluation treats local snippets as unknown, but a reference to a snippet
	// declaration won't take the server's fallback path.
	const client_only = dynamic
		? expression.type === 'Identifier' &&
			scope.get(expression.name)?.initial?.type === 'SnippetBlock'
		: !!(pending_attribute || pending_snippet);

	return { pending_attribute, pending_snippet, dynamic, client_only };
}

/**
 * @param {boolean} transparent
 * @returns {AST.Fragment}
 */
export function create_fragment(transparent = false) {
	return {
		type: 'Fragment',
		nodes: [],
		metadata: {
			transparent,
			dynamic: false
		}
	};
}

/**
 * @param {AST.SvelteBody | AST.SvelteDocument | AST.SvelteOptionsRaw | AST.SvelteWindow} node
 */
export function disallow_children(node) {
	const { nodes } = node.fragment;

	if (nodes.length > 0) {
		const first = nodes[0];
		const last = nodes[nodes.length - 1];

		e.svelte_meta_invalid_content({ start: first.start, end: last.end }, { name: node.name });
	}
}

/**
 * @param {string} name
 * @param {SourceLocation | null} name_loc
 * @param {number} start
 * @param {number} end
 * @param {AST.Attribute['value']} value
 * @returns {AST.Attribute}
 */
export function create_attribute(name, name_loc, start, end, value) {
	return {
		type: 'Attribute',
		start,
		end,
		name,
		name_loc,
		value,
		metadata: {
			delegated: false,
			needs_clsx: false
		}
	};
}
export class ExpressionMetadata {
	/** True if the expression references state directly, or _might_ (via member/call expressions) */
	has_state = false;

	/** True if the expression involves a call expression (often, it will need to be wrapped in a derived) */
	has_call = false;

	/** True if the expression contains `await` */
	has_await = false;

	/** True if the expression includes a member expression */
	has_member_expression = false;

	/** True if the expression includes an assignment or an update */
	has_assignment = false;

	/**
	 * All the bindings that are referenced eagerly (not inside functions) in this expression
	 * @type {Set<Binding>}
	 */
	dependencies = new Set();

	/**
	 * True if the expression references state directly, or _might_ (via member/call expressions)
	 * @type {Set<Binding>}
	 */
	references = new Set();

	/** @type {null | Set<Expression>} */
	#blockers = null;

	#get_blockers() {
		if (!this.#blockers) {
			this.#blockers = new Set();

			for (const r of this.references) {
				if (r.blocker) this.#blockers.add(r.blocker);
			}
		}

		return this.#blockers;
	}

	blockers() {
		return b.array([...this.#get_blockers()]);
	}

	has_blockers() {
		return this.#get_blockers().size > 0;
	}

	/**
	 * @param {ExpressionMetadata} other
	 */
	has_more_blockers_than(other) {
		for (const blocker of this.#get_blockers()) {
			if (!other.#get_blockers().has(blocker)) {
				return true;
			}
		}

		return false;
	}

	is_async() {
		return this.has_await || this.#get_blockers().size > 0;
	}

	/**
	 * @param {ExpressionMetadata} source
	 */
	merge(source) {
		this.has_state ||= source.has_state;
		this.has_call ||= source.has_call;
		this.has_await ||= source.has_await;
		this.has_member_expression ||= source.has_member_expression;
		this.has_assignment ||= source.has_assignment;
		this.#blockers = null; // so that blockers are recalculated

		for (const r of source.references) this.references.add(r);
		for (const b of source.dependencies) this.dependencies.add(b);
	}
}

/**
 * @param {Expression | PrivateIdentifier} node
 */
export function get_name(node) {
	if (node.type === 'Literal') return String(node.value);
	if (node.type === 'PrivateIdentifier') return '#' + node.name;
	if (node.type === 'Identifier') return node.name;

	return null;
}

/**
 * @param {StateFields | null} fields
 * @param {PropertyDefinition | MemberExpression} node
 */
export function get_state_field(fields, node) {
	if (!fields || (node.type === 'PropertyDefinition' && node.static)) return;
	const key = node.type === 'PropertyDefinition' ? node.key : node.property;
	if (key.type === 'PrivateIdentifier') {
		// Private names are lexically scoped, even when the receiver isn't `this`.
		while (fields && !fields.private.has(key.name)) fields = fields.parent;
		return fields?.private.get(key.name) ?? undefined;
	}
	if (node.type === 'PropertyDefinition' && node.computed) {
		const field = fields.public.get(node);
		if (field || key.type !== 'Literal') return field;
	}
	if (node.computed && key.type !== 'Literal') return;
	const name = get_name(key);
	return name === null ? undefined : fields.public.get(name);
}

/**
 * Checks if an <option>, <optgroup>, or <select> element has rich content that requires special hydration handling.
 * Rich content is anything beyond simple text, expressions, and comments for <option>,
 * anything beyond <option> children for <optgroup>,
 * or anything beyond <option>, <optgroup>, and empty text for <select>.
 * Control flow blocks are recursively checked - they only count as rich content if they contain rich content.
 * @param {AST.RegularElement} node
 * @returns {boolean}
 */
export function is_customizable_select_element(node) {
	if (node.name === 'select' || node.name === 'optgroup' || node.name === 'option') {
		for (const child of find_descendants(node.fragment)) {
			if (child.type === 'RegularElement') {
				if (node.name === 'select' && child.name !== 'option' && child.name !== 'optgroup') {
					return true;
				}

				if (node.name === 'optgroup' && child.name !== 'option') {
					return true;
				}

				if (node.name === 'option') {
					return true;
				}
			}

			// Text nodes directly in <select> or <optgroup> are rich content
			else if (child.type === 'Text') {
				if (node.name === 'select' || node.name === 'optgroup') {
					return true;
				}
			}

			// Any non-RegularElement, non-Text node is rich content
			else {
				return true;
			}
		}
	}

	return false;
}

/**
 * @param {AST.Fragment | null} fragment
 * @returns {Iterable<AST.SvelteNode>}
 */
function* find_descendants(fragment) {
	if (fragment === null) return;

	for (const node of fragment.nodes) {
		switch (node.type) {
			case 'SnippetBlock':
			case 'DebugTag':
			case 'ConstTag':
			case 'DeclarationTag':
			case 'Comment':
			case 'ExpressionTag':
				break;

			case 'Text':
				if (node.data.trim() !== '') {
					yield node;
				}
				break;

			case 'IfBlock':
				yield* find_descendants(node.consequent);
				yield* find_descendants(node.alternate);
				break;

			case 'EachBlock':
				yield* find_descendants(node.body);
				yield* find_descendants(node.fallback ?? null);
				break;

			case 'KeyBlock':
				yield* find_descendants(node.fragment);
				break;

			case 'AwaitBlock':
				yield* find_descendants(node.pending);
				yield* find_descendants(node.then);
				yield* find_descendants(node.catch);
				break;

			case 'SvelteBoundary':
				yield* find_descendants(node.fragment);
				break;

			default:
				yield node;
		}
	}
}
