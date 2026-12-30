/** @import { UpdateExpression } from 'estree' */
/** @import { Context } from '../types.js' */
import { get_state_field, has_rebound_this } from '../../../nodes.js';
import { is_derived_rune } from '../../../../../utils.js';
import * as b from '#compiler/builders';
import { visit_private_field } from '../../shared/assignments.js';

/**
 * @param {UpdateExpression} node
 * @param {Context} context
 */
export function UpdateExpression(node, context) {
	const argument = node.argument;

	if (
		argument.type === 'MemberExpression' &&
		argument.property.type === 'PrivateIdentifier' &&
		!(argument.object.type === 'ThisExpression' && has_rebound_this(context.path))
	) {
		const field = get_state_field(context.state.state_fields, argument);
		if (is_derived_rune(field?.type)) {
			return b.call(
				node.prefix ? '$.update_accessor_pre' : '$.update_accessor',
				visit_private_field(argument, context),
				node.operator === '--' && b.literal(-1)
			);
		}
	}

	if (argument.type === 'Identifier') {
		const binding = context.state.scope.get(argument.name);

		if (binding?.kind === 'store_sub') {
			return b.call(
				node.prefix ? '$.update_store_pre' : '$.update_store',
				b.assignment('??=', b.id('$$store_subs'), b.object([])),
				b.literal(argument.name),
				b.id(argument.name.slice(1)),
				node.operator === '--' && b.literal(-1)
			);
		}

		if (binding?.kind === 'derived') {
			return b.call(
				node.prefix ? '$.update_accessor_pre' : '$.update_accessor',
				binding.node,
				node.operator === '--' && b.literal(-1)
			);
		}
	}

	return context.next();
}
