/** @import { AST } from '#compiler' */
/** @import { Context } from '../types' */
import { get_boundary_pending } from '../../nodes.js';
import * as e from '../../../errors.js';
import { is_expression_attribute } from '../../../utils/ast.js';
import { mark_subtree_dynamic } from './shared/fragment.js';

const valid = ['onerror', 'failed', 'pending'];

/**
 * @param {AST.SvelteBoundary} node
 * @param {Context} context
 */
export function SvelteBoundary(node, context) {
	for (const attribute of node.attributes) {
		if (attribute.type !== 'Attribute' || !valid.includes(attribute.name)) {
			e.svelte_boundary_invalid_attribute(attribute);
		}

		if (!is_expression_attribute(attribute)) {
			e.svelte_boundary_invalid_attribute_value(attribute);
		}
	}

	mark_subtree_dynamic(context.path);

	const { client_only } = get_boundary_pending(node, context.state.scope);
	if (!context.state.client_only && client_only) {
		context.next({ ...context.state, client_only: node });
	} else {
		context.next();
	}
}
