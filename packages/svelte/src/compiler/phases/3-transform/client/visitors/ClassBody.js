/** @import { ClassBody, Expression, MethodDefinition, PropertyDefinition, StaticBlock } from 'estree' */
/** @import { StateField } from '#compiler' */
/** @import { ClientTransformState, Context } from '../types' */
import * as b from '#compiler/builders';
import { dev } from '../../../../state.js';
import { should_proxy } from '../../../scope.js';
import { is_state_rune } from '../../../../../utils.js';
import { get_name } from '../../../nodes.js';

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

	for (const [name, field] of state_fields) {
		if (name[0] === '#') {
			if (field.getter) {
				body.push(
					b.method(
						'get',
						field.getter,
						[],
						[b.return(b.call('$.get', b.member(b.this, field.key)))]
					)
				);
			}
			continue;
		}

		// insert backing fields for stuff declared in the constructor
		if (field.node.type === 'AssignmentExpression') {
			const member = b.member(b.this, field.key);

			const key = b.key(name);

			body.push(
				b.prop_def(field.key, null),

				b.method('get', key, [], [b.return(b.call('$.get', member))]),

				b.method(
					'set',
					key,
					[b.id('value')],
					[b.stmt(b.call('$.set', member, b.id('value'), field.proxy && b.true))]
				)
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

		const name = !definition.static && !definition.computed && get_name(definition.key);
		const field = name && /** @type {StateField} */ (state_fields.get(name));

		if (!field) {
			body.push(/** @type {PropertyDefinition} */ (context.visit(definition, child_state)));
			continue;
		}

		if (field.node !== definition) {
			// Private fields initialized in the constructor still need a declaration.
			if (name[0] === '#') body.push(b.prop_def(definition.key, null));
			continue;
		}

		const call = build_class_field(name, field, context, child_state);
		if (name[0] === '#') {
			body.push(b.prop_def(definition.key, call));
		} else {
			const member = b.member(b.this, field.key);

			body.push(
				b.prop_def(field.key, call),

				b.method('get', definition.key, [], [b.return(b.call('$.get', member))]),

				b.method(
					'set',
					definition.key,
					[b.id('value')],
					[b.stmt(b.call('$.set', member, b.id('value'), field.proxy && b.true))]
				)
			);
		}
	}

	return { ...node, body };
}

/**
 * @param {string} name
 * @param {StateField} field
 * @param {Context} context
 * @param {ClientTransformState} state
 */
export function build_class_field(name, field, context, state) {
	const arg = /** @type {Expression | undefined} */ (field.value.arguments[0]);
	const is_state = is_state_rune(field.type);
	if (field.node.type === 'AssignmentExpression') state = { ...state, in_constructor: is_state };
	if (!is_state && field.type !== '$derived.by') state = { ...state, in_async: false };

	let value;
	if (arg) {
		value = /** @type {Expression} */ (context.visit(arg, state));
		if (field.proxy && should_proxy(arg, state.scope)) {
			value = b.call('$.proxy', value);
		}
	}

	const call = is_state
		? b.call(b.id('$.state', field.value.callee.loc), value)
		: b.call(
				'$.derived',
				field.type === '$derived.by' ? value : b.arrow([], /** @type {Expression} */ (value))
			);

	if (dev) {
		const declaration = context.path.findLast(
			(parent) => parent.type === 'ClassDeclaration' || parent.type === 'ClassExpression'
		);
		return b.call('$.tag', call, b.literal(`${declaration?.id?.name ?? '[class]'}.${name}`));
	}

	return call;
}
