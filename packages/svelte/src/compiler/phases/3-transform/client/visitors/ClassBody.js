/** @import { ClassBody, Expression, MethodDefinition, PropertyDefinition, StaticBlock } from 'estree' */
/** @import { StateField } from '#compiler' */
/** @import { ClientTransformState, Context } from '../types' */
import * as b from '#compiler/builders';
import { dev } from '../../../../state.js';
import { should_proxy } from '../../../scope.js';
import { is_derived_by_rune, is_derived_deep_rune, is_state_rune } from '../../../../../utils.js';
import { class_keys } from '../../utils.js';
import { get_name, get_state_field } from '../../../nodes.js';
import { build_deep_derived } from './shared/declarations.js';
import { get_onchange, with_onchange } from './shared/state.js';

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

	for (const field of state_fields.private.values()) {
		if (field?.getter) {
			body.push(
				b.method('get', field.getter, [], [b.return(b.call('$.get', b.member(b.this, field.key)))])
			);
		}
	}

	for (const [name, field] of state_fields.public) {
		if (typeof name !== 'string') continue;

		// insert backing fields for stuff declared in the constructor
		if (field.node.type === 'AssignmentExpression') {
			const member = b.member(b.this, field.key);
			const value = field.proxy ? b.call('$.proxy', b.id('value')) : b.id('value');

			const key = b.key(name);

			body.push(
				b.prop_def(field.key, null),

				b.method('get', key, [], [b.return(b.call('$.get', member))]),

				b.method('set', key, [b.id('value')], [b.stmt(b.call('$.set', member, value))])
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

		if (!field) {
			body.push(/** @type {PropertyDefinition} */ (context.visit(definition, child_state)));
			continue;
		}

		if (field.node !== definition) {
			// Private fields initialized in the constructor still need a declaration.
			if (definition.key.type === 'PrivateIdentifier') body.push(b.prop_def(definition.key, null));
			continue;
		}

		const label = definition.computed ? '[computed]' : `.${get_name(definition.key)}`;
		const call = build_class_field(label, field, context, child_state);
		if (definition.key.type === 'PrivateIdentifier') {
			body.push(b.prop_def(definition.key, call));
		} else {
			const member = b.member(b.this, field.key);
			const value = field.proxy ? b.call('$.proxy', b.id('value')) : b.id('value');
			const [get, set] = class_keys(definition, context);

			body.push(
				b.prop_def(field.key, call),

				b.method('get', get, [], [b.return(b.call('$.get', member))], definition.computed),

				b.method(
					'set',
					set,
					[b.id('value')],
					[b.stmt(b.call('$.set', member, value))],
					definition.computed
				)
			);
		}
	}

	return { ...node, body };
}

/**
 * @param {string} label
 * @param {StateField} field
 * @param {Context} context
 * @param {ClientTransformState} state
 */
export function build_class_field(label, field, context, state) {
	const arg = /** @type {Expression | undefined} */ (field.value.arguments[0]);
	const is_state = is_state_rune(field.type);
	const is_by = is_derived_by_rune(field.type);
	if (field.node.type === 'AssignmentExpression') state = { ...state, in_constructor: is_state };
	if (!is_state && !is_by) state = { ...state, in_async: false };

	let value;
	if (arg) {
		value = /** @type {Expression} */ (context.visit(arg, state));
		if (field.proxy && !is_by && should_proxy(arg, state.scope)) {
			value = b.call('$.proxy', value);
		}
		if (is_by && is_derived_deep_rune(field.type)) {
			value = build_deep_derived(value);
		}
	}

	/** @type {Expression} */
	let call = is_state
		? b.call(b.id('$.state', field.value.callee.loc), value)
		: b.call('$.derived', is_by ? value : b.arrow([], /** @type {Expression} */ (value)));

	if (is_state) {
		const options = /** @type {Expression | undefined} */ (field.value.arguments[1]);
		call = with_onchange(call, get_onchange(options, context));
	}

	if (dev) {
		const declaration = context.path.findLast(
			(parent) => parent.type === 'ClassDeclaration' || parent.type === 'ClassExpression'
		);
		return b.call('$.tag', call, b.literal(`${declaration?.id?.name ?? '[class]'}${label}`));
	}

	return call;
}
