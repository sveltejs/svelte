/** @import { AssignmentExpression, AssignmentOperator, Expression, Identifier, LogicalOperator, Pattern } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { ComponentClientTransformState, Context } from '../types.js' */
import * as b from '#compiler/builders';
import {
	build_assignment_value,
	get_attribute_expression,
	is_event_attribute,
	is_expression_async
} from '../../../../utils/ast.js';
import { dev, locate_node } from '../../../../state.js';
import { build_getter } from '../utils.js';
import { should_proxy, get_rune } from '../../../scope.js';
import { assign_state_field, visit_assignment_expression } from '../../shared/assignments.js';
import { validate_mutation } from './shared/utils.js';
import { get_name, get_state_field } from '../../../nodes.js';

/**
 * @param {AssignmentExpression} node
 * @param {Context} context
 */
export function AssignmentExpression(node, context) {
	const expression = /** @type {Expression} */ (
		visit_assignment_expression(node, context, build_assignment) ?? context.next()
	);

	return validate_mutation(node, context, expression);
}

/**
 * Determines whether the value will be coerced on assignment (as with e.g. `+=`).
 * If not, we may need to proxify the value, or warn that the value will not be
 * proxified in time
 * @param {AssignmentOperator} operator
 */
function is_non_coercive_operator(operator) {
	return ['=', '||=', '&&=', '??='].includes(operator);
}

/**
 * @param {AssignmentOperator} operator
 * @param {Pattern} left
 * @param {Expression} right
 * @param {Context} context
 * @returns {Expression | null}
 */
function build_assignment(operator, left, right, context) {
	if (context.state.analysis.runes && left.type === 'MemberExpression') {
		const field = get_state_field(context.state.state_fields, left);

		if (field) {
			// special case — state declaration in class constructor
			if (field.node.type === 'AssignmentExpression' && left === field.node.left) {
				const rune = get_rune(right, context.state.scope);

				if (rune) {
					const child_state = {
						...context.state,
						in_constructor: rune !== '$derived' && rune !== '$derived.by'
					};

					let value = /** @type {Expression} */ (context.visit(right, child_state));

					if (dev) {
						const declaration = context.path.findLast(
							(parent) => parent.type === 'ClassDeclaration' || parent.type === 'ClassExpression'
						);
						value = b.call(
							'$.tag',
							value,
							b.literal(`${declaration?.id?.name ?? '[class]'}.${get_name(left.property)}`)
						);
					}

					return assign_state_field(left, field.key, value, context);
				}
			}

			// special case — assignment to private state field
			if (left.property.type === 'PrivateIdentifier') {
				const logical_operator = ['||=', '&&=', '??='].includes(operator)
					? /** @type {LogicalOperator} */ (operator.slice(0, -1))
					: null;
				let value = /** @type {Expression} */ (
					context.visit(
						logical_operator === null ? build_assignment_value(operator, left, right) : right
					)
				);

				const needs_proxy =
					field.type === '$state' &&
					is_non_coercive_operator(operator) &&
					should_proxy(value, context.state.scope);

				const assignment = b.call('$.set', left, value, needs_proxy && b.true);

				return logical_operator === null
					? assignment
					: b.logical(
							logical_operator,
							/** @type {Expression} */ (context.visit(left)),
							assignment
						);
			}
		}
	}

	let object = left;

	while (object.type === 'MemberExpression') {
		// @ts-expect-error
		object = object.object;
	}

	if (object.type !== 'Identifier') {
		return null;
	}

	const binding = context.state.scope.get(object.name);
	if (!binding) return null;

	const transform = Object.hasOwn(context.state.transform, object.name)
		? context.state.transform[object.name]
		: null;

	const path = context.path.map((node) => node.type);

	// reassignment
	if (object === left && transform?.assign) {
		let value = /** @type {Expression} */ (
			context.visit(build_assignment_value(operator, left, right))
		);

		let proxy = false;
		if (
			binding.kind !== 'prop' &&
			binding.kind !== 'bindable_prop' &&
			binding.kind !== 'raw_state' &&
			binding.kind !== 'derived' &&
			binding.kind !== 'store_sub' &&
			context.state.analysis.runes &&
			should_proxy(right, context.state.scope) &&
			is_non_coercive_operator(operator)
		) {
			const directive = context.path.at(-1);
			const element = context.path.at(-2);

			if (directive?.type === 'BindDirective' && element?.type === 'RegularElement') {
				// Only checkbox groups and multiple selects create fresh arrays. Check the
				// element itself since `type` and `multiple` can come from spread attributes.
				const node = /** @type {ComponentClientTransformState} */ (context.state).node;
				let multiple;
				if (directive.name === 'group') {
					multiple = b.binary('===', b.member(node, 'type'), b.literal('checkbox'));
				} else if (directive.name === 'value' && element.name === 'select') {
					multiple = b.member(node, 'multiple');
				}

				if (multiple) {
					value = b.conditional(
						multiple,
						b.call('$.proxy_selection', transform.read(object), value),
						value
					);
				}
			} else {
				proxy = true;
			}
		}

		return transform.assign(object, value, proxy);
	}

	// mutation
	if (transform?.mutate) {
		let mutation = transform.mutate(
			object,
			b.assignment(
				operator,
				/** @type {Pattern} */ (context.visit(left)),
				/** @type {Expression} */ (context.visit(right))
			)
		);

		if (binding.legacy_indirect_bindings.size > 0) {
			mutation = b.sequence([
				mutation,
				b.call(
					'$.invalidate_inner_signals',
					b.arrow(
						[],
						b.block(
							Array.from(binding.legacy_indirect_bindings).map((binding) =>
								b.stmt(build_getter({ ...binding.node }, context.state))
							)
						)
					)
				)
			]);
		}

		return mutation;
	}

	// in cases like `(object.items ??= []).push(value)`, we may need to warn
	// if the value gets proxified, since the proxy _isn't_ the thing that
	// will be pushed to. we do this by transforming it to something like
	// `$.assign(object, 'items', '??=', () => [])`
	let should_transform =
		dev &&
		path.at(-1) !== 'ExpressionStatement' &&
		is_non_coercive_operator(operator) &&
		!context.state.scope.evaluate(right).is_primitive;

	// special case — ignore `onclick={() => (...)}`
	if (
		path.at(-1) === 'ArrowFunctionExpression' &&
		(path.at(-2) === 'RegularElement' || path.at(-2) === 'SvelteElement')
	) {
		const element = /** @type {AST.RegularElement} */ (context.path.at(-2));

		const attribute = element.attributes.find((attribute) => {
			if (attribute.type !== 'Attribute' || !is_event_attribute(attribute)) {
				return false;
			}

			const expression = get_attribute_expression(attribute);

			return expression === context.path.at(-1);
		});

		if (attribute) {
			should_transform = false;
		}
	}

	// special case — ignore `bind:prop={getter, (v) => (...)}` / `bind:value={x.y}`
	if (
		path.at(-1) === 'BindDirective' ||
		path.at(-1) === 'Component' ||
		path.at(-1) === 'SvelteComponent' ||
		(path.at(-1) === 'ArrowFunctionExpression' &&
			(path.at(-2) === 'BindDirective' ||
				(path.at(-2) === 'Component' && path.at(-3) === 'Fragment') ||
				(path.at(-2) === 'SequenceExpression' &&
					(path.at(-3) === 'Component' ||
						path.at(-3) === 'SvelteComponent' ||
						path.at(-3) === 'BindDirective'))))
	) {
		should_transform = false;
	}

	if (left.type === 'MemberExpression' && should_transform) {
		const needs_lazy_getter = operator !== '=';
		const needs_async = needs_lazy_getter && is_expression_async(right);
		/** @type {Expression} */
		let e = b.call(
			needs_async ? '$.assign_async' : '$.assign',
			/** @type {Expression} */ (left.object),
			/** @type {Expression} */ (
				left.computed ? left.property : b.literal(/** @type {Identifier} */ (left.property).name)
			),
			b.literal(operator),
			needs_lazy_getter ? b.arrow([], right, needs_async) : right,
			b.literal(locate_node(left))
		);
		if (needs_async) {
			e = b.await(e);
		}
		return /** @type {Expression} */ (context.visit(e));
	}

	return null;
}
