/** @import { AssignmentExpression, CallExpression, ClassBody, PropertyDefinition, Expression, PrivateIdentifier, MethodDefinition } from 'estree' */
/** @import { StateFields } from '../../types' */
/** @import { Context } from '../types' */
import * as b from '#compiler/builders';
import { get_rune } from '../../scope.js';
import * as e from '../../../errors.js';
import { is_derived_deep_rune, is_state_creation_rune } from '../../../../utils.js';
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

	/** @type {StateFields} */
	const state_fields = {
		parent: context.state.state_fields,
		public: new Map(),
		private: new Map(),
		has_computed_declaration: false
	};
	context.state.analysis.classes.set(node, state_fields);

	// Generated getters can be referenced from nested classes, so reserve their names too.
	const private_names = context.state.private_names ?? new Map();
	/** @type {Map<string, PropertyDefinition | MethodDefinition>} */
	const private_ids = new Map();
	for (const member of node.body) {
		if (member.type === 'StaticBlock' || member.key.type !== 'PrivateIdentifier') continue;
		const name = member.key.name;
		private_ids.set(name, member);
		if (!private_names.has(name)) private_names.set(name, 0);
		state_fields.private.set(name, null);
	}

	/** @param {string} id */
	function unique(id) {
		const base = id;
		let n = private_names.get(base) ?? 0;
		// Cache the suffix so sibling classes do not repeat an ever-growing collision search.
		while (private_names.has(id)) id = `${base}_${++n}`;
		private_names.set(base, n);
		private_names.set(id, 0);
		return id;
	}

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
	 * @param {import('../../scope.js').Scope} [scope]
	 */
	function handle(node, key, value, scope = context.state.scope) {
		const rune = get_rune(value, scope);
		if (!rune || !is_state_creation_rune(rune)) return;

		const call = /** @type {CallExpression} */ (value);
		const proxy = rune === '$state' || rune === '$state.deep' || is_derived_deep_rune(rune);
		if (key.type === 'PrivateIdentifier') {
			if (state_fields.private.get(key.name)) {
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
			state_fields.private.set(key.name, { node, type: rune, proxy, key, value: call });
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

		const id =
			typeof name === 'string' && name && name !== 'constructor'
				? name.replace(regex_invalid_identifier_chars, '_')
				: `_${index++}`;
		state_fields.public.set(name, {
			node,
			type: rune,
			proxy,
			key: b.private_id(unique(id)),
			value: call
		});
	}

	for (const child of node.body) {
		if (child.type === 'StaticBlock') continue;
		if (child.type === 'PropertyDefinition') {
			if (child.static) continue;
			if (child.computed && !child.value) state_fields.has_computed_declaration = true;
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
		const scope = context.state.scopes.get(constructor.value);
		for (const statement of constructor.value.body.body) {
			if (statement.type !== 'ExpressionStatement') continue;
			if (statement.expression.type !== 'AssignmentExpression') continue;
			if (statement.expression.operator !== '=') continue;

			const { left, right } = statement.expression;

			if (left.type !== 'MemberExpression') continue;
			if (left.object.type !== 'ThisExpression') continue;
			if (left.computed && left.property.type !== 'Literal') continue;

			handle(statement.expression, left.property, right, scope);
		}
	}

	context.next({ ...context.state, state_fields, private_names });

	// Optional chains need a getter so that reading a signal doesn't break the chain.
	for (const field of state_fields.private.values()) {
		if (field?.getter) field.getter.name = unique('_' + field.key.name);
	}
}
