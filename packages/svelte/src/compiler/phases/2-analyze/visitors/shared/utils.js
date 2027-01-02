/** @import { AssignmentExpression, Expression, ForInStatement, ForOfStatement, Literal, Node, Pattern, Super, UpdateExpression, VariableDeclarator } from 'estree' */
/** @import { AST, Binding } from '#compiler' */
/** @import { AnalysisState, Context } from '../../types' */
/** @import { Scope } from '../../../scope' */
/** @import { NodeLike } from '../../../../errors.js' */
import * as e from '../../../../errors.js';
import {
	extract_identifiers,
	get_attribute_expression,
	get_parent
} from '../../../../utils/ast.js';
import * as w from '../../../../warnings.js';
import * as b from '#compiler/builders';
import { get_rune } from '../../../scope.js';
import { ExpressionMetadata, get_state_field } from '../../../nodes.js';

/**
 * Binding patterns are evaluated synchronously. Their references can block the
 * render, but are not dependencies of the collection or promise expression.
 * @param {Pattern} pattern
 * @param {ExpressionMetadata} metadata
 * @param {Context} context
 */
export function visit_block_pattern(pattern, metadata, context) {
	// In legacy mode the collection's references also determine its reactive reads.
	if (pattern.type === 'Identifier' || !context.state.analysis.runes) {
		context.visit(pattern);
		return;
	}

	const expression = new ExpressionMetadata();
	context.visit(pattern, { ...context.state, expression });
	for (const binding of expression.references) metadata.references.add(binding);
}

/**
 * @param {AssignmentExpression | UpdateExpression | ForInStatement | ForOfStatement | AST.BindDirective} node
 * @param {Pattern | Expression} argument
 * @param {Context} context
 */
export function validate_assignment(node, argument, context) {
	validate_no_const_assignment(node, argument, context.state.scope, node.type === 'BindDirective');

	if (
		node.type !== 'BindDirective' &&
		context.state.analysis.runes &&
		context.state.ast_type === 'template' &&
		context.state.expression &&
		!context.path.some(
			(parent, i) =>
				parent.type === 'ArrowFunctionExpression' ||
				parent.type === 'FunctionExpression' ||
				parent.type === 'FunctionDeclaration' ||
				parent.type === 'BindDirective' ||
				// Instance field initializers are deferred, unlike computed keys and static fields.
				(parent.type === 'PropertyDefinition' &&
					!parent.static &&
					parent.value === (context.path[i + 1] ?? node))
		)
	) {
		for (const id of extract_identifiers(/** @type {Pattern} */ (argument))) {
			const binding = context.state.scope.get(id.name);

			if (
				binding?.kind === 'state' ||
				binding?.kind === 'raw_state' ||
				binding?.kind === 'derived' ||
				binding?.kind === 'prop' ||
				binding?.kind === 'bindable_prop'
			) {
				e.state_invalid_assignment(node);
			}
		}
	}

	if (argument.type === 'Identifier') {
		const binding = context.state.scope.get(argument.name);

		if (context.state.analysis.runes) {
			if (
				context.state.analysis.props_id != null &&
				binding?.node === context.state.analysis.props_id
			) {
				e.constant_assignment(node, { thing: '$props.id()' });
			}

			if (binding?.kind === 'each') {
				e.each_item_invalid_assignment(node);
			}
		} else if (binding?.kind === 'each') {
			context.state.analysis.legacy_each_assignment ??= node;
		}

		if (binding?.kind === 'snippet') {
			e.snippet_parameter_assignment(node);
		}
	}

	if (argument.type === 'MemberExpression' && argument.object.type === 'ThisExpression') {
		// Check declaration order only within this constructor, not against an enclosing class.
		const fields = context.state.state_fields;
		const field =
			argument.property.type === 'PrivateIdentifier'
				? fields?.private.get(argument.property.name)
				: get_state_field(fields, argument);

		if (field && field.node.type === 'AssignmentExpression' && node !== field.node) {
			let i = context.path.length;
			while (i--) {
				const parent = context.path[i];

				if (
					parent.type === 'FunctionDeclaration' ||
					parent.type === 'FunctionExpression' ||
					parent.type === 'ArrowFunctionExpression'
				) {
					const grandparent = get_parent(context.path, i - 1);

					if (
						grandparent.type === 'MethodDefinition' &&
						grandparent.kind === 'constructor' &&
						/** @type {number} */ (node.start) < /** @type {number} */ (field.node.start)
					) {
						e.state_field_invalid_assignment(node);
					}

					break;
				}
			}
		}
	}
}

/**
 * @param {NodeLike} node
 * @param {Pattern | Expression} argument
 * @param {Scope} scope
 * @param {boolean} is_binding
 */
export function validate_no_const_assignment(node, argument, scope, is_binding) {
	if (argument.type === 'ArrayPattern') {
		for (const element of argument.elements) {
			if (element) {
				validate_no_const_assignment(node, element, scope, is_binding);
			}
		}
	} else if (argument.type === 'ObjectPattern') {
		for (const element of argument.properties) {
			if (element.type === 'Property') {
				validate_no_const_assignment(node, element.value, scope, is_binding);
			}
		}
	} else if (argument.type === 'Identifier') {
		const binding = scope.get(argument.name);
		if (
			binding?.declaration_kind === 'import' ||
			(binding?.declaration_kind === 'const' && binding.kind !== 'each')
		) {
			// e.invalid_const_assignment(
			// 	node,
			// 	is_binding,
			// 	// This takes advantage of the fact that we don't assign initial for let directives and then/catch variables.
			// 	// If we start doing that, we need another property on the binding to differentiate, or give up on the more precise error message.
			// 	binding.kind !== 'state' &&
			// 		binding.kind !== 'raw_state' &&
			// 		(binding.kind !== 'normal' || !binding.initial)
			// );

			// TODO have a more specific error message for assignments to things like `{:then foo}`
			const thing = binding.declaration_kind === 'import' ? 'import' : 'constant';

			if (is_binding) {
				e.constant_binding(node, { thing });
			} else {
				e.constant_assignment(node, { thing });
			}
		}
	}
}

/**
 * Validates that the opening of a control flow block is `{` immediately followed by the expected character.
 * In legacy mode whitespace is allowed inbetween. TODO remove once legacy mode is gone and move this into parser instead.
 * @param {{start: number; end: number}} node
 * @param {AnalysisState} state
 * @param {string} expected
 */
export function validate_opening_tag(node, state, expected) {
	if (state.analysis.source[node.start + 1] !== expected) {
		// avoid a sea of red and only mark the first few characters
		e.block_unexpected_character(
			{ start: node.start, end: node.start + 5 },
			{ character: expected }
		);
	}
}

/**
 * @param {AST.Fragment | null | undefined} node
 * @param {Context} context
 */
export function validate_block_not_empty(node, context) {
	if (!node) return;
	// Assumption: If the block has zero elements, someone's in the middle of typing it out,
	// so don't warn in that case because it would be distracting.
	if (node.nodes.length === 1 && node.nodes[0].type === 'Text' && !node.nodes[0].raw.trim()) {
		w.block_empty(node.nodes[0]);
	}
}

/**
 * @param {VariableDeclarator} node
 * @param {AnalysisState} state
 */
export function ensure_no_module_import_conflict(node, state) {
	const ids = extract_identifiers(node.id);
	for (const id of ids) {
		if (
			state.ast_type === 'instance' &&
			state.scope === state.analysis.instance.scope &&
			state.analysis.module.scope.get(id.name)?.declaration_kind === 'import'
		) {
			e.declaration_duplicate_module_import(node.id);
		}
	}
}

/**
 * A 'safe' identifier means that the `foo` in `foo.bar` or `foo()` will not
 * call functions that require component context to exist
 * @param {Expression | Super} expression
 * @param {Scope} scope
 */
export function is_safe_identifier(expression, scope) {
	let node = expression;
	while (node.type === 'MemberExpression') node = node.object;

	if (node.type !== 'Identifier') return false;

	const binding = scope.get(node.name);
	if (!binding) return true;

	if (binding.kind === 'store_sub') {
		return is_safe_identifier({ name: node.name.slice(1), type: 'Identifier' }, scope);
	}

	return (
		binding.declaration_kind !== 'import' &&
		binding.kind !== 'prop' &&
		binding.kind !== 'bindable_prop' &&
		binding.kind !== 'rest_prop'
	);
}

/**
 * @param {Expression | Literal | Super} node
 * @param {Context} context
 * @returns {boolean}
 */
export function is_pure(node, context) {
	if (node.type === 'Literal') {
		return true;
	}

	if (node.type === 'CallExpression') {
		if (!is_pure(node.callee, context)) {
			return false;
		}
		for (let arg of node.arguments) {
			if (!is_pure(arg.type === 'SpreadElement' ? arg.argument : arg, context)) {
				return false;
			}
		}
		return true;
	}

	if (node.type !== 'Identifier' && node.type !== 'MemberExpression') {
		return false;
	}

	// A fresh proxy must be memoized even when its input is a literal.
	const rune = get_rune(b.call(node), context.state.scope);
	if (rune === '$effect.tracking' || rune === '$state.deep') {
		return false;
	}

	/** @type {Expression | Super | null} */
	let left = node;
	while (left.type === 'MemberExpression') {
		left = left.object;
	}

	if (!left) return false;

	if (left.type === 'Identifier') {
		const binding = context.state.scope.get(left.name);
		if (binding === null) return true; // globals are assumed to be safe
	} else if (is_pure(left, context)) {
		return true;
	}

	// TODO add more cases (safe Svelte imports, etc)
	return false;
}

/**
 * Checks that the exported name is not a derived or reassigned state variable.
 * @param {Node} node
 * @param {Scope} scope
 * @param {string} name
 */
export function validate_export(node, scope, name) {
	const binding = scope.get(name);
	if (!binding) return;

	if (binding.kind === 'derived') {
		e.derived_invalid_export(node);
	}

	if ((binding.kind === 'state' || binding.kind === 'raw_state') && binding.reassigned) {
		e.state_invalid_export(node);
	}
}

/**
 * Warns when an event attribute uses the shorthand form (`{onclick}`) but the
 * referenced name isn't declared, so it silently resolves to the global handler.
 * @param {AST.Attribute & { value: [AST.ExpressionTag] | AST.ExpressionTag }} attribute
 * @param {Context} context
 */
export function check_global_event_reference(attribute, context) {
	const value = get_attribute_expression(attribute);

	if (
		value.type === 'Identifier' &&
		value.name === attribute.name &&
		!context.state.scope.get(value.name)
	) {
		w.attribute_global_event_reference(attribute, { name: attribute.name });
	}
}
