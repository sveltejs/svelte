/** @import { FunctionDeclaration } from 'estree' */
/** @import { ComponentContext } from '../types' */
import { visit_function } from './shared/function.js';

/**
 * @param {FunctionDeclaration} node
 * @param {ComponentContext} context
 */
export function FunctionDeclaration(node, context) {
	return visit_function(node, context);
}
