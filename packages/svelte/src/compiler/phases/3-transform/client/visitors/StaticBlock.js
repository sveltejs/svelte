/** @import { Declaration, Statement, StaticBlock, VariableDeclaration } from 'estree' */
/** @import { ComponentContext } from '../types' */
import { add_state_transformers } from './shared/declarations.js';

/**
 * @param {StaticBlock} node
 * @param {ComponentContext} context
 */
export function StaticBlock(node, context) {
	add_state_transformers(context);

	/** @type {StaticBlock['body']} */
	const body = [];
	for (const child of node.body) {
		const visited = /** @type {Declaration | Statement} */ (context.visit(child));
		if (
			visited.type === 'ClassDeclaration' &&
			'metadata' in visited &&
			visited.metadata !== null &&
			typeof visited.metadata === 'object' &&
			'computed_field_declarations' in visited.metadata
		) {
			body.push(
				.../** @type {VariableDeclaration[]} */ (visited.metadata.computed_field_declarations)
			);
		}
		body.push(visited);
	}

	return {
		...node,
		body
	};
}
