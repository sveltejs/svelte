/** @import { Expression } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { ComponentContext } from '../types.js' */
import * as b from '#compiler/builders';
import { create_child_block } from './shared/utils.js';

/**
 * Only called for hoisted `{$inspect(...)}` tags in dev mode.
 * @param {AST.ExpressionTag} node
 * @param {ComponentContext} context
 */
export function ExpressionTag(node, context) {
	const expression = /** @type {Expression} */ (context.visit(node.expression));

	context.state.template.push(
		...create_child_block(
			[b.stmt(expression)],
			node.metadata.expression.blockers(),
			node.metadata.expression.has_await
		)
	);
}
