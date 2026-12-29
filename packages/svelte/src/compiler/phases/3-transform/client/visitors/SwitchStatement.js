/** @import { Expression, SwitchCase, SwitchStatement } from 'estree' */
/** @import { ComponentContext } from '../types' */
import { add_state_transformers } from './shared/declarations.js';

/**
 * @param {SwitchStatement} node
 * @param {ComponentContext} context
 */
export function SwitchStatement(node, context) {
	// the discriminant is evaluated before the declarations in the cases exist
	const discriminant = /** @type {Expression} */ (context.visit(node.discriminant));

	add_state_transformers(context);

	return {
		...node,
		discriminant,
		cases: node.cases.map((node) => /** @type {SwitchCase} */ (context.visit(node)))
	};
}
