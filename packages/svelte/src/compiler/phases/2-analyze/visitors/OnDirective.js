/** @import { AST } from '#compiler' */
/** @import { Context } from '../types' */
import { is_passive_event } from '../../../../utils.js';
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
		e.incompatible_with_custom_renderer(node, { message: '`on:`' });
	}

	const parent = context.path.at(-1);
	const { name, modifiers, expression } = node;
	const capture = modifiers.includes('capture');
	const passive = modifiers.includes('passive');
	const nonpassive =
		modifiers.includes('nonpassive') ||
		(is_passive_event(name) && modifiers.includes('preventDefault'));

	if (passive || nonpassive) {
		const options = `{ passive: ${passive}${capture ? ', capture: true' : ''} }`;
		w.event_directive_deprecated(
			node,
			expression ? { name, options } : { name, forward_options: options }
		);
	} else if (expression && parent && is_component_node(parent)) {
		w.event_directive_deprecated(node, { name });
	} else {
		const attribute = `on${name}${capture ? 'capture' : ''}`;
		w.event_directive_deprecated(
			node,
			expression ? { name, attribute } : { name, callback: attribute }
		);
	}

	if (parent?.type === 'SvelteElement' || parent?.type === 'RegularElement') {
		context.state.analysis.event_directive_node ??= node;
	}

	mark_subtree_dynamic(context.path);

	context.next({ ...context.state, expression: node.metadata.expression });
}
