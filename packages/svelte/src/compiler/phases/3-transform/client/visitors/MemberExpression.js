/** @import { MemberExpression } from 'estree' */
/** @import { Context } from '../types' */
import { get_state_field, is_direct_state_access } from '../../../nodes.js';
import { is_optional_chain } from '../../../../utils/ast.js';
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
			if (is_direct_state_access(context.state, field)) {
				return b.member(node, 'v');
			}
			if (field.getter && is_optional_chain(node)) {
				return { ...node, property: field.getter };
			}
			return b.call('$.get', node);
		}
	}

	context.next();
}
