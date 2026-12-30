/** @import { MemberExpression } from 'estree' */
/** @import { Context } from '../types' */
import { get_state_field, has_rebound_this } from '../../../nodes.js';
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
			if (node.object.type === 'ThisExpression' && has_rebound_this(context.path)) {
				context.next();
				return;
			}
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

	context.next();
}
