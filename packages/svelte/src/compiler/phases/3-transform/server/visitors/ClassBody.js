/** @import { CallExpression, ClassBody, Expression, MethodDefinition, PropertyDefinition, StaticBlock } from 'estree' */
/** @import { Context } from '../types.js' */
import { is_derived_rune, is_state_rune } from '../../../../../utils.js';
import * as b from '#compiler/builders';
import { class_keys } from '../../utils.js';
import { get_state_field } from '../../../nodes.js';

/**
 * @param {ClassBody} node
 * @param {Context} context
 */
export function ClassBody(node, context) {
	const state_fields = context.state.analysis.classes.get(node);

	if (!state_fields) {
		// in legacy mode, do nothing
		context.next();
		return;
	}

	/** @type {Array<MethodDefinition | PropertyDefinition | StaticBlock>} */
	const body = [];

	const child_state = { ...context.state, state_fields };

	for (const [name, field] of state_fields.public) {
		if (typeof name !== 'string') continue;

		// insert backing fields for stuff declared in the constructor
		if (field.node.type === 'AssignmentExpression' && is_derived_rune(field.type)) {
			const member = b.member(b.this, field.key);

			body.push(
				b.prop_def(field.key, null),
				b.method('get', b.key(name), [], [b.return(b.call(member))]),
				b.method('set', b.key(name), [b.id('$$value')], [b.return(b.call(member, b.id('$$value')))])
			);
		}
	}

	// Replace parts of the class body
	for (const definition of node.body) {
		if (definition.type !== 'PropertyDefinition') {
			body.push(
				/** @type {MethodDefinition | StaticBlock} */ (context.visit(definition, child_state))
			);
			continue;
		}

		const field = get_state_field(state_fields, definition);

		if (!field || definition.key.type === 'PrivateIdentifier' || is_state_rune(field.type)) {
			const property = /** @type {PropertyDefinition} */ (context.visit(definition, child_state));
			// The initializer belongs to the inner class, but the key is evaluated outside it.
			if (field && definition.computed && field.node === definition) {
				property.key = /** @type {Expression} */ (context.visit(definition.key));
			}
			body.push(property);
		} else if (field.node === definition) {
			// public derived field
			const member = b.member(b.this, field.key);
			const [get, set] = class_keys(definition, context);

			body.push(
				b.prop_def(
					field.key,
					/** @type {CallExpression} */ (context.visit(field.value, child_state))
				),

				b.method('get', get, [], [b.return(b.call(member))], definition.computed),
				b.method(
					'set',
					set,
					[b.id('$$value')],
					[b.return(b.call(member, b.id('$$value')))],
					definition.computed
				)
			);
		}
	}

	return { ...node, body };
}
