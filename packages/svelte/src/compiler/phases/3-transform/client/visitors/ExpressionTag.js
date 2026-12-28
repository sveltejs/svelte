/** @import { Expression } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { ComponentContext } from '../types' */
import * as b from '#compiler/builders';

/**
 * Only called for hoisted `{$inspect(...)}` tags in dev mode.
 * @param {AST.ExpressionTag} node
 * @param {ComponentContext} context
 */
export function ExpressionTag(node, context) {
	const expression = /** @type {Expression} */ (context.visit(node.expression));
	const blockers = node.metadata.expression.blockers();

	if (blockers.elements.length > 0) {
		context.state.init.push(
			b.stmt(b.call('$.template_effect', b.thunk(expression), b.array([]), b.array([]), blockers))
		);
	} else {
		context.state.init.push(b.stmt(expression));
	}
}
