/** @import { Expression, Identifier } from 'estree' */
/** @import { AST, Binding } from '#compiler' */
/** @import { Context } from '../types' */
import is_reference from 'is-reference';
import { should_proxy, get_rune } from '../../scope.js';
import * as e from '../../../errors.js';
import * as w from '../../../warnings.js';
import { is_rune } from '../../../../utils.js';
import { mark_subtree_dynamic } from './shared/fragment.js';
import { is_component_node } from '../../nodes.js';

/**
 * @param {Identifier} node
 * @param {Context} context
 */
export function Identifier(node, context) {
	let i = context.path.length;
	let parent = /** @type {Expression} */ (context.path[--i]);

	if (!is_reference(node, parent)) {
		return;
	}

	mark_subtree_dynamic(context.path);

	// If we are using arguments outside of a function, then throw an error
	if (
		node.name === 'arguments' &&
		!context.path.some((n) => n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression')
	) {
		e.invalid_arguments_usage(node);
	}

	// `$$slots` exists even in runes mode
	if (node.name === '$$slots') {
		context.state.analysis.uses_slots = true;
	}

	if (context.state.analysis.runes) {
		if (
			is_rune(node.name) &&
			context.state.scope.get(node.name) === null &&
			context.state.scope.get(node.name.slice(1))?.kind !== 'store_sub'
		) {
			/** @type {Expression} */
			let current = node;
			let name = node.name;

			while (parent.type === 'MemberExpression') {
				if (parent.computed) e.rune_invalid_computed_property(parent);
				name += `.${/** @type {Identifier} */ (parent.property).name}`;

				current = parent;
				parent = /** @type {Expression} */ (context.path[--i]);

				if (!is_rune(name)) {
					if (name === '$effect.active') {
						e.rune_renamed(parent, { name: '$effect.active', replacement: '$effect.tracking' });
					}

					if (name === '$state.frozen') {
						e.rune_renamed(parent, { name: '$state.frozen', replacement: '$state.raw' });
					}

					if (name === '$state.is') {
						e.rune_removed(parent, { name: '$state.is' });
					}

					e.rune_invalid_name(parent, { name });
				}
			}

			if (parent.type !== 'CallExpression' || parent.callee !== current) {
				e.rune_missing_parentheses(current);
			}
		}
	}

	let binding = context.state.scope.get(node.name);

	if (!context.state.analysis.runes) {
		if (node.name === '$$props') {
			context.state.analysis.uses_props = true;
		}

		if (node.name === '$$restProps') {
			context.state.analysis.uses_rest_props = true;
		}
	}

	if (binding) {
		if (context.state.expression) {
			context.state.expression.dependencies.add(binding);
			context.state.expression.references.add(binding);
			context.state.expression.has_state ||=
				binding.kind !== 'static' &&
				(binding.kind === 'prop' ||
					binding.kind === 'bindable_prop' ||
					binding.kind === 'rest_prop' ||
					!binding.is_function()) &&
				!context.state.scope.evaluate(node).is_known;
		}

		const declaration_tag_depth = context.state.declaration_tag_function_depth;

		// `{let/const ...}` declarations run once when their fragment is created, so non-closure reads
		// of reactive bindings from the same or an enclosing scope only capture the initial value
		const is_declaration_tag_read =
			declaration_tag_depth !== -1 &&
			context.state.function_depth === declaration_tag_depth &&
			binding.scope.function_depth <= declaration_tag_depth;

		if (
			node !== binding.node &&
			(context.state.function_depth === binding.scope.function_depth || is_declaration_tag_read) &&
			((context.state.analysis.runes &&
				// If we have $state that can be proxied or frozen and isn't re-assigned, then that means
				// it's likely not using a primitive value and thus this warning isn't that helpful.
				((binding.kind === 'state' &&
					(binding.reassigned ||
						(binding.initial?.type === 'CallExpression' &&
							binding.initial.arguments.length === 1 &&
							binding.initial.arguments[0].type !== 'SpreadElement' &&
							!should_proxy(binding.initial.arguments[0], context.state.scope)))) ||
					binding.kind === 'raw_state' ||
					binding.kind === 'derived' ||
					binding.kind === 'prop' ||
					binding.kind === 'bindable_prop' ||
					binding.kind === 'rest_prop')) ||
				// declaration tags can also be used when not explicitly in runes mode, so these
				// don't depend on it. items can change in place unless the item itself is the key
				(is_declaration_tag_read &&
					((binding.kind === 'each' && !is_identity_keyed_each_binding(binding, context)) ||
						// indexes of keyed each blocks are updated in place when items move
						(binding.kind === 'template' && binding.initial?.type === 'EachBlock') ||
						// snippet parameters are getters and can change without re-rendering the snippet
						binding.kind === 'snippet'))) &&
			// We're only concerned with reads here
			!is_assignment_target(node, context) &&
			parent.type !== 'UpdateExpression'
		) {
			let type = 'closure';

			let i = context.path.length;
			while (i--) {
				const parent = context.path[i];

				if (
					parent.type === 'ArrowFunctionExpression' ||
					parent.type === 'FunctionDeclaration' ||
					parent.type === 'FunctionExpression'
				) {
					break;
				}

				if (parent.type === 'VariableDeclarator' && parent.init === (context.path[i + 1] ?? node)) {
					type = '`$derived(...)`';
					break;
				}
			}

			w.state_referenced_locally(node, { name: node.name, type });
		}

		if (
			context.state.reactive_statement &&
			binding.scope === context.state.analysis.module.scope &&
			binding.reassigned
		) {
			w.reactive_declaration_module_script_dependency(node);
		}

		if (binding.metadata?.is_template_declaration && context.state.options.experimental.async) {
			let snippet_name;

			// Find out if this references a {@const ...}/{let/const ...} declaration of an implicit children snippet
			// when it is itself inside a snippet block at the same level. If so, error.
			for (let i = context.path.length - 1; i >= 0; i--) {
				const parent = context.path[i];
				const grand_parent = context.path[i - 1];

				if (parent.type === 'SnippetBlock') {
					snippet_name = parent.expression.name;
				} else if (
					snippet_name &&
					grand_parent &&
					parent.type === 'Fragment' &&
					(is_component_node(grand_parent) ||
						(grand_parent.type === 'SvelteBoundary' &&
							(snippet_name === 'failed' || snippet_name === 'pending')))
				) {
					if (
						is_component_node(grand_parent)
							? grand_parent.metadata.scopes.default === binding.scope
							: context.state.scopes.get(parent) === binding.scope
					) {
						e.const_tag_invalid_reference(node, { name: node.name });
					} else {
						break;
					}
				}
			}
		}
	}
}

/**
 * Whether the given identifier is a write target within an assignment or loop assignment pattern
 * (e.g. `[a] = ...` or `for (a of ...)`), excluding reads in iterables, computed keys or default values
 * @param {Identifier} node
 * @param {Context} context
 */
function is_assignment_target(node, context) {
	let child = /** @type {AST.SvelteNode} */ (node);

	for (let i = context.path.length - 1; i >= 0; i--) {
		const parent = context.path[i];

		switch (parent.type) {
			case 'AssignmentExpression':
			case 'ForOfStatement':
			case 'ForInStatement':
				return parent.left === child;
			case 'ArrayPattern':
			case 'ObjectPattern':
				break;
			case 'Property':
				if (parent.value !== child) return false;
				break;
			case 'AssignmentPattern':
				if (parent.left !== child) return false;
				break;
			case 'RestElement':
				if (parent.argument !== child) return false;
				break;
			default:
				return false;
		}

		child = parent;
	}

	return false;
}

/**
 * Whether the given `each` binding is used as its own key
 * @param {Binding} binding
 * @param {Context} context
 */
function is_identity_keyed_each_binding(binding, context) {
	for (let i = context.path.length - 1; i >= 0; i--) {
		const node = context.path[i];

		if (node.type === 'EachBlock' && context.state.scopes.get(node) === binding.scope) {
			return (
				node.key?.type === 'Identifier' &&
				node.context?.type === 'Identifier' &&
				node.key.name === node.context.name
			);
		}
	}

	return false;
}
