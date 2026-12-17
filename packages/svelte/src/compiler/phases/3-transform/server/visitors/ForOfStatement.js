/** @import { ForOfStatement } from 'estree' */
/** @import { Context } from '../types.js' */
import { visit_for_of_statement } from '../../shared/assignments.js';

/**
 * @param {ForOfStatement} node
 * @param {Context} context
 */
export function ForOfStatement(node, context) {
	return visit_for_of_statement(node, context);
}
