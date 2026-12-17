/** @import { AST } from '#compiler' */
/** @import { Context } from '../types' */
import * as e from '../../../errors.js';
import * as w from '../../../warnings.js';
import { custom_renderer } from '../../../state.js';
import { is_component_node } from '../../nodes.js';
import { mark_subtree_dynamic } from './shared/fragment.js';

/**
 * @param {AST.OnDirective} node
 * @param {Context} context
 */
export function OnDirective(node, context) {
	if (custom_renderer) {
		e.incompatible_with_custom_renderer(node, '`on:`');
	}

	const parent = context.path.at(-1);

	if (parent && is_component_node(parent)) {
		w.event_directive_deprecated(node, node.name);
	} else {
		const capture = node.modifiers.includes('capture') ? 'capture' : '';
		w.event_directive_deprecated(node, node.name, `on${node.name}${capture}`);
	}

	if (parent?.type === 'SvelteElement' || parent?.type === 'RegularElement') {
		context.state.analysis.event_directive_node ??= node;
	}

	mark_subtree_dynamic(context.path);

	context.next({ ...context.state, expression: node.metadata.expression });
}
