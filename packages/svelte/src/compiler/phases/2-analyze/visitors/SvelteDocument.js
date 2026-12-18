/** @import { AST } from '#compiler' */
/** @import { Context } from '../types' */
import { disallow_children } from '../../nodes.js';
import * as e from '../../../errors.js';
import { custom_renderer } from '../../../state.js';
import { is_event_attribute } from '../../../utils/ast.js';
import { check_global_event_reference } from './shared/utils.js';

/**
 * @param {AST.SvelteDocument} node
 * @param {Context} context
 */
export function SvelteDocument(node, context) {
	if (custom_renderer) {
		e.incompatible_with_custom_renderer(node, { message: '`<svelte:document>`' });
	}

	disallow_children(node);

	for (const attribute of node.attributes) {
		if (attribute.type === 'Attribute' && is_event_attribute(attribute)) {
			check_global_event_reference(attribute, context);
		} else if (attribute.type === 'SpreadAttribute' || attribute.type === 'Attribute') {
			e.illegal_element_attribute(attribute, { name: 'svelte:document' });
		}
	}

	context.next();
}
