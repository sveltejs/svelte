/** @import { AST } from '#compiler' */
/** @import { Context } from '../types' */
import * as e from '../../../errors.js';
import { custom_renderer } from '../../../state.js';

import { mark_subtree_dynamic } from './shared/fragment.js';

/**
 * @param {AST.TransitionDirective} node
 * @param {Context} context
 */
export function TransitionDirective(node, context) {
	for (const modifier of node.modifiers) {
		if (modifier !== 'local' && modifier !== 'global') {
			e.transition_invalid_modifier(node, { modifier });
		}
	}

	if (custom_renderer) {
		const directive = node.intro && node.outro ? '`transition:`' : node.intro ? '`in:`' : '`out:`';
		e.incompatible_with_custom_renderer(node, { message: directive });
	}

	mark_subtree_dynamic(context.path);

	context.next({ ...context.state, expression: node.metadata.expression });

	if (node.metadata.expression.has_await) {
		e.illegal_await_expression(node);
	}
}
