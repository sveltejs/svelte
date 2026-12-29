/** @import { ForStatement, StaticBlock } from 'estree' */
/** @import { ComponentContext } from '../types' */
import { add_state_transformers } from './shared/declarations.js';

/**
 * Also used for `for` scopes, which can declare state outside a `BlockStatement`
 * @param {StaticBlock | ForStatement} node
 * @param {ComponentContext} context
 */
export function StaticBlock(node, context) {
	add_state_transformers(context);
	context.next();
}
