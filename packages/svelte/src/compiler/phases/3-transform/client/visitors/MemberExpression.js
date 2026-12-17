/** @import { MemberExpression } from 'estree' */
/** @import { Context } from '../types' */
import { is_state_rune } from '../../../../../utils.js';
import * as b from '#compiler/builders';
import { visit_private_field } from '../../shared/assignments.js';

/**
 * @param {MemberExpression} node
 * @param {Context} context
 */
export function MemberExpression(node, context) {
	// rewrite `this.#foo` as `this.#foo.v` inside a constructor
	if (node.property.type === 'PrivateIdentifier') {
		const field = context.state.state_fields.get('#' + node.property.name);

		if (field) {
			node = visit_private_field(node, context);
			return context.state.in_constructor && is_state_rune(field.type)
				? b.member(node, 'v')
				: b.call('$.get', node);
		}
	}

	context.next();
}
