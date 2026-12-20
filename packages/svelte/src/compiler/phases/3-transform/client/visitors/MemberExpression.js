/** @import { MemberExpression } from 'estree' */
/** @import { Context } from '../types' */
import { is_optional_chain } from '../../../../utils/ast.js';
import * as b from '#compiler/builders';

/**
 * @param {MemberExpression} node
 * @param {Context} context
 */
export function MemberExpression(node, context) {
	// rewrite `this.#foo` as `this.#foo.v` inside a constructor
	if (node.property.type === 'PrivateIdentifier') {
		const field = context.state.state_fields?.private.get(node.property.name);

		if (field) {
			if (context.state.in_constructor && (field.type === '$state.raw' || field.type === '$state'))
				return b.member(node, 'v');
			if (field.getter && is_optional_chain(node)) {
				return { ...node, property: field.getter };
			}
			return b.call('$.get', node);
		}
	}

	context.next();
}
