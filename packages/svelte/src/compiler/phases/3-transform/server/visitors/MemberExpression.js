/** @import { ClassBody, MemberExpression } from 'estree' */
/** @import { Context } from '../types.js' */
import { is_derived_rune } from '../../../../../utils.js';
import * as b from '#compiler/builders';
import { visit_private_field } from '../../shared/assignments.js';

/**
 * @param {MemberExpression} node
 * @param {Context} context
 */
export function MemberExpression(node, context) {
	if (context.state.analysis.runes && node.property.type === 'PrivateIdentifier') {
		const field = context.state.state_fields?.private.get(node.property.name);

		if (is_derived_rune(field?.type)) {
			return b.call(visit_private_field(node, context));
		}
	}

	context.next();
}
