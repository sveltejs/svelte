/** @import { AST } from '#compiler' */
/** @import { Context } from '../types' */
import { mark_subtree_dynamic } from './shared/fragment.js';
import { validate_block_not_empty, validate_opening_tag } from './shared/utils.js';

/**
 * @param {AST.KeyBlock} node
 * @param {Context} context
 */
export function KeyBlock(node, context) {
	// The runtime uses the component's mode to choose key comparison semantics.
	context.state.analysis.needs_context = true;

	validate_block_not_empty(node.fragment, context);

	if (context.state.analysis.runes) {
		validate_opening_tag(node, context.state, '#');
	}

	mark_subtree_dynamic(context.path);

	for (const expression of node.expressions) {
		context.visit(expression, { ...context.state, expression: node.metadata.expression });
	}
	context.visit(node.fragment);
}
