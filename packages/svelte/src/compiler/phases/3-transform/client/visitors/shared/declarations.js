/** @import { AssignmentExpression, Expression, Identifier, Pattern, Statement, UpdateExpression } from 'estree' */
/** @import { ComponentClientTransformState, ComponentContext, Context } from '../../types' */
/** @import { DestructuredAssignment } from '../../../../../utils/ast.js' */
import { dev } from '../../../../../state.js';
import { is_state_source } from '../../utils.js';
import * as b from '#compiler/builders';

/**
 * Turns `foo` into `$.get(foo)`
 * @param {Identifier} node
 */
export function get_value(node) {
	return b.call('$.get', node);
}

/**
 * Turns `$.get(foo).bar.baz` into `$.untrack(() => $.get(foo)).bar.baz`
 * @param {Expression} expression
 * @returns {Expression}
 */
function untrack_object(expression) {
	if (expression.type === 'MemberExpression') {
		return {
			...expression,
			object: untrack_object(/** @type {Expression} */ (expression.object))
		};
	}

	return expression.type === 'Identifier' ? expression : b.call('$.untrack', b.thunk(expression));
}

/**
 * In legacy mode, mutating an object invalidates the source it came from. The object must be
 * read without tracking it, otherwise an effect that causes the mutation —
 * by writing to a binding, for example — depends on the source that it invalidates, and loops
 * @param {AssignmentExpression | UpdateExpression} mutation
 */
export function untrack_mutation(mutation) {
	return mutation.type === 'AssignmentExpression'
		? b.assignment(
				mutation.operator,
				/** @type {Pattern} */ (untrack_object(/** @type {Expression} */ (mutation.left))),
				mutation.right
			)
		: b.update(mutation.operator, untrack_object(mutation.argument), mutation.prefix);
}

/**
 * @param {Expression} expression
 */
export function build_deep_derived(expression) {
	const fn = b.id('$$fn');
	const derived = b.arrow([], b.call('$.proxy', b.call(fn)));

	return b.call(b.arrow([fn], derived), expression);
}

/**
 * Register each binding as we go, so that subsequent defaults in the same
 * snippet parameter or each block can read it, including inside temporaries.
 * @param {DestructuredAssignment} path
 * @param {ComponentContext} context
 * @param {ComponentClientTransformState} state
 * @param {Statement[]} declarations
 */
export function build_block_binding(path, context, state, declarations) {
	const id = /** @type {Identifier} */ (path.node);
	const expression = /** @type {Expression} */ (context.visit(path.expression, state));

	// Memoize defaults and shared intermediates. Stores may mutate an object
	// in place, so even the intermediate must use safe equality in runes mode.
	const memoize = path.is_intermediate || path.has_default_value;
	const fn = b.thunk(expression);
	const read = memoize ? get_value : b.call;
	state.transform[id.name] = { read };
	declarations.push(b.let(id, memoize ? b.call('$.derived_safe_equal', fn) : fn));

	// In dev, trigger any 'Cannot access x before initialization' errors eagerly.
	if (dev && !path.is_intermediate) declarations.push(b.stmt(read(b.id(id.name))));
}

/**
 *
 * @param {Context | ComponentContext} context
 */
export function add_state_transformers(context) {
	for (const [name, binding] of context.state.scope.declarations) {
		if (
			is_state_source(binding, context.state.analysis) ||
			binding.kind === 'derived' ||
			binding.kind === 'legacy_reactive'
		) {
			context.state.transform[name] = {
				read: binding.declaration_kind === 'var' ? (node) => b.call('$.safe_get', node) : get_value,
				assign: (node, value, proxy = false) => {
					let call = b.call('$.set', node, proxy ? b.call('$.proxy', value) : value);

					if (context.state.scope.get(`$${node.name}`)?.kind === 'store_sub') {
						call = b.call('$.store_unsub', call, b.literal(`$${node.name}`), b.id('$$stores'));
					}

					return call;
				},
				mutate: (node, mutation) => {
					if (context.state.analysis.runes) {
						return mutation;
					}

					return b.call('$.mutate', node, untrack_mutation(mutation));
				},
				update: (node) => {
					return b.call(
						node.prefix ? '$.update_pre' : '$.update',
						node.argument,
						node.operator === '--' && b.literal(-1)
					);
				}
			};
		}
	}
}
