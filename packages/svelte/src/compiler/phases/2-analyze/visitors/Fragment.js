/** @import { AST } from '#compiler' */
/** @import { Context } from '../types.js' */
import * as e from '../../../errors.js';
import { MAX_TEMPLATE_DEPTH } from '../../nodes.js';

/**
 * @param {AST.Fragment} node
 * @param {Context} context
 */
export function Fragment(node, context) {
	// The parser can't tell which else-if branches will generate nested blocks.
	const template_depth = (context.state.template_depth ?? -1) + 1;
	if (template_depth > MAX_TEMPLATE_DEPTH && !node.metadata.is_leaf) {
		const parent = /** @type {AST.TemplateNode} */ (context.path.at(-1));
		e.template_too_deep(parent.start, { limit: String(MAX_TEMPLATE_DEPTH) });
	}

	context.next({ ...context.state, template_depth, fragment: node, async_consts: undefined });
}
