/** @import { AssignmentExpression, CallExpression, ClassBody, PropertyDefinition, Expression, PrivateIdentifier, MethodDefinition } from 'estree' */
/** @import { StateFields } from '../../types' */
/** @import { Context } from '../types' */
import * as b from '#compiler/builders';
import { get_rune } from '../../scope.js';
import * as e from '../../../errors.js';
import { is_state_creation_rune } from '../../../../utils.js';
import { get_name } from '../../nodes.js';
import { regex_invalid_identifier_chars } from '../../patterns.js';

/**
 * @param {ClassBody} node
 * @param {Context} context
 */
export function ClassBody(node, context) {
	if (!context.state.analysis.runes) {
		context.next();
		return;
	}

	// A generated private name must not hide a private name from an enclosing class.
	/** @type {Map<string, PropertyDefinition | MethodDefinition | null>} */
	const private_ids = new Map();
	for (const ancestor of [...context.path, node]) {
		if (ancestor.type !== 'ClassBody') continue;
		for (const member of ancestor.body) {
			if (member.type !== 'StaticBlock' && member.key.type === 'PrivateIdentifier') {
				private_ids.set(member.key.name, ancestor === node ? member : null);
			}
		}
	}

	/** @type {StateFields} */
	const state_fields = { public: new Map(), private: new Map() };
	context.state.analysis.classes.set(node, state_fields);

	/** @type {Map<string, string>} */
	const fields = new Map();
	/** @type {typeof fields} */
	const statics = new Map();

	/** @type {MethodDefinition | null} */
	let constructor = null;
	let index = 0;

	/**
	 * @param {PropertyDefinition | AssignmentExpression} node
	 * @param {Expression | PrivateIdentifier} key
	 * @param {Expression | null | undefined} value
	 */
	function handle(node, key, value) {
		const rune = get_rune(value, context.state.scope);
		if (!rune || !is_state_creation_rune(rune)) return;

		const call = /** @type {CallExpression} */ (value);
		if (key.type === 'PrivateIdentifier') {
			if (state_fields.private.has(key.name)) {
				e.state_field_duplicate(node, { name: '#' + key.name });
			}
			const declaration = private_ids.get(key.name);
			if (
				node.type === 'AssignmentExpression' &&
				declaration &&
				(declaration.type === 'MethodDefinition' || declaration.value)
			) {
				e.duplicate_class_field(node, { name: '#' + key.name });
			}
			state_fields.private.set(key.name, { node, type: rune, key, value: call });
			return;
		}

		const name = node.type === 'PropertyDefinition' && node.computed ? node : get_name(key);
		if (name === null) return;
		if (typeof name === 'string') {
			if (state_fields.public.has(name)) e.state_field_duplicate(node, { name });
			if (node.type === 'AssignmentExpression' && fields.has(name) && fields.get(name) !== 'prop') {
				e.duplicate_class_field(node, { name });
			}
		}

		let id =
			typeof name === 'string' && name && name !== 'constructor'
				? name.replace(regex_invalid_identifier_chars, '_')
				: `_${index++}`;
		while (private_ids.has(id)) id = '_' + id;
		private_ids.set(id, null);
		state_fields.public.set(name, { node, type: rune, key: b.private_id(id), value: call });
	}

	for (const child of node.body) {
		if (child.type === 'StaticBlock') continue;
		if (child.type === 'PropertyDefinition') {
			if (child.static) continue;
			handle(child, child.key, child.value);
		} else if (child.kind === 'constructor') {
			constructor = child;
			continue;
		}

		if (child.computed || child.key.type === 'PrivateIdentifier') continue;

		const name = /** @type {string} */ (get_name(child.key));
		const members = child.static ? statics : fields;
		const kind =
			child.type === 'MethodDefinition' ? child.kind : child.value ? 'assigned_prop' : 'prop';
		const previous = members.get(name);
		if (
			!previous ||
			(kind === 'method' && (previous === 'get' || previous === 'set' || previous === 'accessor'))
		) {
			members.set(name, kind);
		} else if ((previous === 'get' && kind === 'set') || (previous === 'set' && kind === 'get')) {
			members.set(name, 'accessor');
		} else {
			e.duplicate_class_field(child, { name });
		}
	}

	if (constructor) {
		for (const statement of constructor.value.body.body) {
			if (statement.type !== 'ExpressionStatement') continue;
			if (statement.expression.type !== 'AssignmentExpression') continue;

			const { left, right } = statement.expression;

			if (left.type !== 'MemberExpression') continue;
			if (left.object.type !== 'ThisExpression') continue;
			if (left.computed && left.property.type !== 'Literal') continue;

			handle(statement.expression, left.property, right);
		}

		// An empty [key] declaration must not shadow a constructor-generated accessor.
		for (const field of node.body) {
			if (field.type !== 'PropertyDefinition' || field.static || !field.computed || field.value) {
				continue;
			}
			let key = field.key;
			if (key.type === 'Identifier') {
				const binding = context.state.scope.get(key.name);
				if (
					binding?.declaration_kind !== 'const' ||
					binding.kind !== 'normal' ||
					binding.initial?.type !== 'Literal' ||
					(binding.scope === context.state.scope &&
						/** @type {number} */ (binding.node.start) > /** @type {number} */ (field.start))
				) {
					continue;
				}
				key = binding.initial;
			}
			if (key.type !== 'Literal' || 'regex' in key) continue;
			const state = state_fields.public.get(String(key.value));
			if (state?.node.type === 'AssignmentExpression') state_fields.public.set(field, state);
		}
	}

	context.next({ ...context.state, state_fields });
}
