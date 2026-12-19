/** @import { MemberExpression } from 'estree' */
/** @import { Context } from '../types' */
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
			const member = /** @type {MemberExpression} */ (context.next() ?? node);
			return context.state.in_constructor &&
				(field.type === '$state.raw' || field.type === '$state')
				? b.member(member, 'v')
				: b.call('$.get', member);
		}
	}

	context.next();
}
