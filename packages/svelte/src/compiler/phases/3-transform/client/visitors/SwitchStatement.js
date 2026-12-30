/** @import { Expression, SwitchCase, SwitchStatement } from 'estree' */
/** @import { ComponentContext } from '../types' */
/** @import { Scope } from '../../../scope' */
import { get_transform } from '../utils.js';
import { add_state_transformers } from './shared/declarations.js';

/**
 * @param {SwitchStatement} node
 * @param {ComponentContext} context
 */
export function SwitchStatement(node, context) {
	// the discriminant is evaluated outside the scope of the cases
	const discriminant = /** @type {Expression} */ (context.visit(node.discriminant));

	const scope = /** @type {Scope} */ (context.state.scopes.get(node));
	const state = { ...context.state, scope, transform: get_transform(scope, context.state) };
	add_state_transformers({ ...context, state });

	return {
		...node,
		discriminant,
		cases: node.cases.map((node) => /** @type {SwitchCase} */ (context.visit(node, state)))
	};
}
