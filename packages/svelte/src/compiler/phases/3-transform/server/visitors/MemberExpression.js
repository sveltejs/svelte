/** @import { ClassBody, MemberExpression } from 'estree' */
/** @import { Context } from '../types.js' */
import { get_state_field } from '../../../nodes.js';
import { is_derived_rune } from '../../../../../utils.js';
import * as b from '#compiler/builders';
import { visit_private_field } from '../../shared/assignments.js';

/**
 * @param {MemberExpression} node
 * @param {Context} context
 */
export function MemberExpression(node, context) {
	if (context.state.analysis.runes && node.property.type === 'PrivateIdentifier') {
		const field = get_state_field(context.state.state_fields, node);

		if (is_derived_rune(field?.type)) {
			return b.call(visit_private_field(node, context));
		}
	}

	context.next();
}
