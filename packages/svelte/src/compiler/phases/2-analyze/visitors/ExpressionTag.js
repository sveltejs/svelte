/** @import { AST } from '#compiler' */
/** @import { Context } from '../types' */
import { is_tag_valid_with_parent } from '../../../../html-tree-validation.js';
import * as e from '../../../errors.js';
import { custom_renderer, dev } from '../../../state.js';
import { is_inspect_tag } from '../../scope.js';
import { mark_subtree_dynamic } from './shared/fragment.js';

/**
 * @param {AST.ExpressionTag} node
 * @param {Context} context
 */
export function ExpressionTag(node, context) {
	const in_template = context.path.at(-1)?.type === 'Fragment';
	const is_inspect = is_inspect_tag(node, context.state.scope);

	if (in_template && !is_inspect && context.state.parent_element && !custom_renderer) {
		const message = is_tag_valid_with_parent('#text', context.state.parent_element);
		if (message) {
			e.node_invalid_placement(node, { message });
		}
	}

	// TODO ideally we wouldn't do this here, we'd just do it on encountering
	// an `Identifier` within the tag. But we currently need to handle `{42}` etc
	if (!is_inspect || dev) {
		mark_subtree_dynamic(context.path);
	}

	context.next({ ...context.state, expression: node.metadata.expression });
}
