/** @import { AST } from '#compiler' */
/** @import { Context } from '../types' */
import { is_text_attribute } from '../../../utils/ast.js';
import * as e from '../../../errors.js';
import * as w from '../../../warnings.js';
import { is_component_node } from '../../nodes.js';
import { warn_slot_attribute } from './shared/attribute.js';
import { mark_subtree_dynamic } from './shared/fragment.js';

/**
 * @param {AST.SlotElement} node
 * @param {Context} context
 */
export function SlotElement(node, context) {
	if (!context.state.analysis.custom_element) {
		w.slot_element_deprecated(node);
	}

	mark_subtree_dynamic(context.path);

	/** @type {string} */
	let name = 'default';

	const parent = context.path.at(-2);

	for (const attribute of node.attributes) {
		if (attribute.type === 'Attribute') {
			if (attribute.name === 'name') {
				if (!is_text_attribute(attribute)) {
					e.slot_element_invalid_name(attribute);
				}

				name = attribute.value[0].data;
				if (name === 'default') {
					e.slot_element_invalid_name_default(attribute);
				}
			} else if (
				attribute.name === 'slot' &&
				context.state.analysis.custom_element &&
				parent &&
				is_component_node(parent) &&
				is_text_attribute(attribute)
			) {
				// The slot is native, but its content is passed to a Svelte component.
				warn_slot_attribute(node, attribute);
			}
		} else if (attribute.type !== 'SpreadAttribute' && attribute.type !== 'LetDirective') {
			e.slot_element_invalid_attribute(attribute);
		}
	}

	const { analysis } = context.state;
	const ce = analysis.custom_element;
	if (analysis.css.ast && ce && (typeof ce !== 'object' || ce.shadow !== 'none')) {
		node.metadata.path = [...context.path];
		analysis.native_slots.push(node);
	}

	analysis.slot_names.set(name, node);

	context.next();
}
