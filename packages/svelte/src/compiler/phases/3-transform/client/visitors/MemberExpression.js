/** @import { Expression, MemberExpression } from 'estree' */
/** @import { Context } from '../types' */
import { get_state_field } from '../../../nodes.js';
import { is_optional_chain } from '../../../../utils/ast.js';
import { is_state_rune } from '../../../../../utils.js';
import { visit_private_field } from '../../shared/assignments.js';
import * as b from '#compiler/builders';

/**
 * @param {MemberExpression} node
 * @param {Context} context
 */
export function MemberExpression(node, context) {
	// rewrite `this.#foo` as `this.#foo.v` inside a constructor
	if (node.property.type === 'PrivateIdentifier') {
		const field = get_state_field(context.state.state_fields, node);

		if (field) {
			node = visit_private_field(node, context);
			if (
				context.state.in_constructor &&
				is_state_rune(field.type) &&
				context.state.state_fields?.private.has(field.key.name)
			) {
				return b.member(node, 'v');
			}
			if (field.getter && is_optional_chain(node)) {
				return { ...node, property: field.getter };
			}
			return b.call('$.get', node);
		}
	}

	// Record the property as it is read. Inspecting the store afterwards
	// could evaluate unrelated getters, and would miss computed properties.
	if (
		node.object.type === 'Identifier' &&
		node.property.type !== 'PrivateIdentifier' &&
		!(node.optional && node.computed) &&
		is_collection_member(node, context)
	) {
		const binding = context.state.scope.get(node.object.name);
		if (
			binding &&
			(binding.kind === 'store_sub' ||
				binding.kind === 'each' ||
				(context.state.analysis.runes &&
					['prop', 'bindable_prop', 'derived', 'snippet'].includes(binding.kind)))
		) {
			const object = /** @type {Expression} */ (context.visit(node.object));
			const key =
				!node.computed && node.property.type === 'Identifier'
					? b.literal(node.property.name)
					: /** @type {Expression} */ (context.visit(node.property));
			return b.call('$.store_member', object, key, node.optional ? b.true : undefined);
		}
	}

	context.next();
}

/**
 * Follow values that can supply a collection, including the return value
 * of a helper. A method call must still have its receiver, and assignments
 * must still have a valid target.
 * @param {MemberExpression} node
 * @param {Context} context
 */
function is_collection_member(node, context) {
	const path = context.path;
	for (let i = path.length - 1; i >= 0; i--) {
		const parent = path[i];
		const child = path[i + 1] ?? node;
		switch (parent.type) {
			case 'VariableDeclaration':
				return parent.declarations.some(
					({ init }) =>
						init?.type === 'CallExpression' &&
						init.arguments[0] === child &&
						init.callee.type === 'Identifier' &&
						init.callee.name === '$derived'
				);
			case 'EachBlock':
				return parent.expression === child;
			case 'Component':
			case 'SvelteComponent':
				return parent.attributes.some(
					(attr) =>
						attr.type === 'Attribute' &&
						attr.value !== true &&
						!Array.isArray(attr.value) &&
						attr.value.expression === child
				);
			case 'ConditionalExpression':
				if (parent.test === child) return false;
				break;
			case 'ArrowFunctionExpression':
				return parent.body === child;
			case 'ReturnStatement':
				return true;
			case 'CallExpression':
				if (parent.callee === node) return false;
				break;
			case 'MemberExpression':
				if (parent.object !== child || (child === node && node.optional && !parent.optional))
					return false;
				break;
			case 'LogicalExpression':
			case 'ChainExpression':
			case 'AwaitExpression':
			case 'SpreadElement':
			case 'ArrayExpression':
				break;
			default:
				return false;
		}
	}
	return false;
}
