/** @import { AssignmentExpression, AssignmentOperator, Expression, Pattern } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { Context, ServerTransformState } from '../types.js' */
import { is_derived_rune, is_state_rune } from '../../../../../utils.js';
import * as b from '#compiler/builders';
import { build_assignment_value } from '../../../../utils/ast.js';
import { get_state_field, has_rebound_this } from '../../../nodes.js';
import { get_rune } from '../../../scope.js';
import {
	assign_state_field,
	visit_assignment_expression,
	visit_private_assignment
} from '../../shared/assignments.js';

/**
 * @param {AssignmentExpression} node
 * @param {Context} context
 */
export function AssignmentExpression(node, context) {
	return visit_assignment_expression(node, context, build_assignment) ?? context.next();
}

/**
 * Only returns an expression if this is not a `$store` assignment, as others can be kept as-is
 * @param {AssignmentOperator} operator
 * @param {Pattern} left
 * @param {Expression} right
 * @param {import('zimmerframe').Context<AST.SvelteNode, ServerTransformState>} context
 * @returns {Expression | null}
 */
function build_assignment(operator, left, right, context) {
	if (
		context.state.analysis.runes &&
		left.type === 'MemberExpression' &&
		(left.object.type === 'ThisExpression' || left.property.type === 'PrivateIdentifier')
	) {
		const field = get_state_field(context.state.state_fields, left);

		// special case — state declaration in class constructor
		if (field && field.node.type === 'AssignmentExpression' && left === field.node.left) {
			const rune = get_rune(right, context.state.scope);

			if (rune) {
				const value = /** @type {Expression} */ (context.visit(right));
				return is_state_rune(rune)
					? b.assignment(operator, left, value)
					: assign_state_field(left, field.key, value, context);
			}
		} else if (
			field &&
			is_derived_rune(field.type) &&
			left.property.type === 'PrivateIdentifier' &&
			!(left.object.type === 'ThisExpression' && has_rebound_this(context.path))
		) {
			return visit_private_assignment(operator, left, right, context);
		}
	}

	let object = left;

	while (object.type === 'MemberExpression') {
		// @ts-expect-error
		object = object.object;
	}

	if (object.type !== 'Identifier') {
		return null;
	}

	if (is_store_name(object.name)) {
		const name = object.name.slice(1);

		if (!context.state.scope.get(name)) {
			return null;
		}

		if (object === left) {
			let value = /** @type {Expression} */ (
				context.visit(build_assignment_value(operator, left, right))
			);

			return b.call('$.store_set', b.id(name), value);
		}

		return b.call(
			'$.store_mutate',
			b.assignment('??=', b.id('$$store_subs'), b.object([])),
			b.literal(object.name),
			b.id(name),
			b.assignment(
				operator,
				/** @type {Pattern} */ (context.visit(left)),
				/** @type {Expression} */ (context.visit(right))
			)
		);
	}

	const binding = context.state.scope.get(object.name);

	// TODO 6.0 this won't work perfectly: once a derived is written to, it will
	// no longer recompute. It might be better to disallow writing to deriveds
	// on the server, to prevent this bug occurring
	if (binding?.kind === 'derived' && object === left) {
		let value = /** @type {Expression} */ (
			context.visit(build_assignment_value(operator, left, right))
		);

		return b.call(object, value);
	}

	return null;
}

/**
 * @param {string} name
 */
function is_store_name(name) {
	return name[0] === '$' && /[A-Za-z_]/.test(name[1]);
}
