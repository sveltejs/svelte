/** @import { AssignmentExpression, CallExpression, ClassBody, PropertyDefinition, Expression, PrivateIdentifier, MethodDefinition } from 'estree' */
/** @import { Binding, Scope } from '#compiler' */
/** @import { StateFields } from '../../types' */
/** @import { Context } from '../types' */
import * as b from '#compiler/builders';
import { get_global_keypath, get_rune } from '../../scope.js';
import * as e from '../../../errors.js';
import { is_state_creation_rune } from '../../../../utils.js';
import { get_name, get_state_field } from '../../nodes.js';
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
	let has_computed = false;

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

		const name =
			node.type === 'PropertyDefinition' && node.computed && key.type !== 'Literal'
				? node
				: get_name(key);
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

		if (child.key.type === 'PrivateIdentifier') continue;
		if (child.computed) {
			has_computed = true;
			continue;
		}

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
	}

	if (has_computed && state_fields.public.size) {
		validate_computed_keys(node, state_fields, context);
	}

	context.next({ ...context.state, state_fields });
}

/**
 * Only reject computed collisions involving a reactive field. Ordinary computed
 * members can override one another, but an own field shadows a generated accessor.
 * @param {ClassBody} node
 * @param {StateFields} state_fields
 * @param {Context} context
 */
function validate_computed_keys(node, state_fields, context) {
	/** @type {Map<string, symbol>} */
	const symbols = new Map();
	/** @type {Map<string | Binding | symbol, boolean>} */
	const seen = new Map();
	for (const member of node.body) {
		if (
			member.type === 'StaticBlock' ||
			member.static ||
			member.key.type === 'PrivateIdentifier' ||
			(member.type === 'MethodDefinition' && member.kind === 'constructor')
		) {
			continue;
		}

		const key = member.key;
		const id = member.computed ? computed_key(key, context.state.scope, symbols) : get_name(key);
		if (id === null) continue;
		const name = typeof id === 'string' ? id : typeof id === 'symbol' ? String(id) : id.node.name;
		const field = member.type === 'PropertyDefinition' && get_state_field(state_fields, member);
		const reactive = !!field && field.node === member;
		const assignment = typeof id === 'string' && state_fields.public.get(id);
		if (assignment && assignment.node.type === 'AssignmentExpression') {
			if (reactive) e.state_field_duplicate(assignment.node, { name });
			// A predeclared field must not shadow the generated prototype accessor.
			if (member.type !== 'PropertyDefinition' || member.value) {
				e.duplicate_class_field(assignment.node, { name });
			}
			if (member.computed && key.type !== 'Literal') {
				if (key.type !== 'Identifier') e.duplicate_class_field(assignment.node, { name });
				state_fields.public.set(member, assignment);
			}
			continue;
		}

		const previous = seen.get(id);
		if (previous || (reactive && previous !== undefined)) {
			if (previous && reactive) e.state_field_duplicate(member, { name });
			e.duplicate_class_field(member, { name });
		}
		seen.set(id, reactive);
	}
}

/**
 * Resolve only keys whose identity is stable. An arbitrary object may coerce
 * to a different property key on each use, even if its binding is constant.
 * @param {Expression} key
 * @param {Scope} scope
 * @param {Map<string, symbol>} symbols
 * @returns {string | Binding | symbol | null}
 */
function computed_key(key, scope, symbols) {
	try {
		const result = scope.evaluate(key);
		if (result.is_known && (result.value === null || typeof result.value !== 'object')) {
			return String(result.value);
		}
	} catch {
		// Partial evaluation can throw even for branches that never execute at runtime.
		return null;
	}

	const binding = key.type === 'Identifier' ? scope.get(key.name) : null;
	if (binding?.reassigned) return null;
	const expression = binding ? binding.initial : key;
	const owner = binding?.scope ?? scope;
	if (
		expression?.type === 'MemberExpression' &&
		!expression.computed &&
		expression.property.type === 'Identifier' &&
		get_global_keypath(expression.object, owner) === 'Symbol'
	) {
		const symbol = Object.getOwnPropertyDescriptor(Symbol, expression.property.name)?.value;
		return typeof symbol === 'symbol' ? symbol : null;
	}
	if (expression?.type === 'CallExpression') {
		const callee = get_global_keypath(expression.callee, owner);
		if (callee === 'Symbol') return binding;
		if (callee === 'Symbol.for') {
			// Do not intern user strings in the compiler's global symbol registry.
			const arg = expression.arguments[0];
			if (arg?.type !== 'Literal') return binding;
			const name = String(arg.value);
			if (!symbols.has(name)) symbols.set(name, Symbol(name));
			return symbols.get(name) ?? null;
		}
	}
	return null;
}
