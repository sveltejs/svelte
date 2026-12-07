/** @import { ArrowFunctionExpression, FunctionDeclaration, FunctionExpression, Node } from 'estree' */
/** @import { ComponentContext } from '../../types' */

/**
 * @param {ArrowFunctionExpression | FunctionDeclaration | FunctionExpression} node
 * @param {ComponentContext} context
 */
export const visit_function = (node, context) => {
	const parent = /** @type {Node} */ (context.path.at(-1));

	context.next({
		...context.state,
		in_constructor:
			node.type === 'FunctionExpression' &&
			parent.type === 'MethodDefinition' &&
			parent.kind === 'constructor',
		in_async: !!node.async
	});
};
