/** @import { Expression, Identifier, Statement } from 'estree' */
/** @import { Binding } from '#compiler' */
/** @import { ClientTransformState, ComponentClientTransformState, ComponentContext, Context } from '../../types' */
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
 * Turns `$.get(foo)` into `$.untrack(() => $.get(foo))`
 * @param {Expression} expression
 */
function untrack(expression) {
	return expression.type === 'Identifier' ? expression : b.call('$.untrack', b.thunk(expression));
}

/**
 * Like `untrack`, but turns `$.get(foo)[i]` into `$.untrack(() => $.get(foo))[i]`,
 * so that it is still possible to assign to the result
 * @param {Expression} expression
 * @returns {Expression}
 */
export function untrack_target(expression) {
	return expression.type === 'MemberExpression'
		? { ...expression, object: untrack(/** @type {Expression} */ (expression.object)) }
		: untrack(expression);
}

/**
 * Mutating an object can invalidate the source it came from. The target of the mutation must
 * read that source without tracking it, otherwise an effect that causes the mutation —
 * by writing to a binding, for example — depends on the source that it invalidates, and loops
 * @template {ClientTransformState} State
 * @param {State} state
 * @param {Iterable<Binding>} [bindings] the bindings that the mutation invalidates, if any
 * @returns {State}
 */
export function untrack_reads(state, bindings) {
	if (bindings === undefined) return state;

	const transform = { ...state.transform };

	for (const binding of bindings) {
		const { name } = binding.node;

		// ignore bindings that are shadowed, or that are not reactive
		if (state.scope.get(name) === binding && Object.hasOwn(transform, name)) {
			const { read } = transform[name];
			transform[name] = { ...transform[name], read: (node) => untrack_target(read(node)) };
		}
	}

	return { ...state, transform };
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

					return b.call('$.mutate', node, mutation);
				},
				invalidates: context.state.analysis.runes ? undefined : [binding],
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
