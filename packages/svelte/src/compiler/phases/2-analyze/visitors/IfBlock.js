/** @import { AST } from '#compiler' */
/** @import { Context } from '../types' */
import { mark_subtree_dynamic } from './shared/fragment.js';
import { validate_block_not_empty, validate_opening_tag } from './shared/utils.js';

/**
 * @param {AST.IfBlock} node
 * @param {Context} context
 */
export function IfBlock(node, context) {
	validate_block_not_empty(node.consequent, context);
	validate_block_not_empty(node.alternate, context);

	if (context.state.analysis.runes) {
		validate_opening_tag(node, context.state, node.elseif ? ':' : '#');
	}

	mark_subtree_dynamic(context.path);

	context.visit(node.test, {
		...context.state,
		expression: node.metadata.expression
	});

	// An else-if with an await or new blockers still generates a nested block.
	const parent = context.path.at(-2);
	const flatten =
		node.elseif &&
		parent?.type === 'IfBlock' &&
		!node.metadata.expression.has_await &&
		!node.metadata.expression.has_more_blockers_than(parent.metadata.expression);

	// A flattened branch replaces its parent's alternate fragment rather than nesting inside it.
	const state = flatten
		? { ...context.state, template_depth: (context.state.template_depth ?? 0) - 1 }
		: context.state;

	context.visit(node.consequent, state);
	if (node.alternate) context.visit(node.alternate, state);

	if (flatten) {
		// Roll the flattened branches into the parent so they're only transformed once.
		parent.metadata.flattened = [node, ...(node.metadata.flattened ?? [])];
		node.metadata.flattened = undefined;
	}
}
