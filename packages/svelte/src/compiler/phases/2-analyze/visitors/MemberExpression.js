/** @import { MemberExpression } from 'estree' */
/** @import { Context } from '../types' */
import { get_state_field, has_rebound_this } from '../../nodes.js';
import * as b from '#compiler/builders';
import { is_optional_chain } from '../../../utils/ast.js';
import * as e from '../../../errors.js';
import { is_pure, is_safe_identifier } from './shared/utils.js';

/**
 * @param {MemberExpression} node
 * @param {Context} context
 */
export function MemberExpression(node, context) {
	if (node.object.type === 'Identifier' && node.property.type === 'Identifier') {
		const binding = context.state.scope.get(node.object.name);
		if (binding?.kind === 'rest_prop' && node.property.name.startsWith('$$')) {
			e.props_illegal_name(node.property);
		}
	}

	// Wrapping a private read in $.get(...) would break the optional chain.
	if (
		node.property.type === 'PrivateIdentifier' &&
		is_optional_chain(node) &&
		!(node.object.type === 'ThisExpression' && has_rebound_this(context.path))
	) {
		const field = get_state_field(context.state.state_fields, node);
		if (field) field.getter ??= b.private_id(node.property.name);
	}

	if (context.state.expression) {
		context.state.expression.has_member_expression = true;
		context.state.expression.has_state ||= !is_pure(node, context);
	}

	if (!is_safe_identifier(node, context.state.scope)) {
		context.state.analysis.needs_context = true;
	}

	context.next();
}
