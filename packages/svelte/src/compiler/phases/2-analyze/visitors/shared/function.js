/** @import { ArrowFunctionExpression, FunctionDeclaration, FunctionExpression } from 'estree' */
/** @import { Context } from '../../types' */

/**
 * @param {ArrowFunctionExpression | FunctionExpression | FunctionDeclaration} node
 * @param {Context} context
 */
export function visit_function(node, context) {
	if (context.state.expression) {
		for (const [name] of context.state.scope.references) {
			const binding = context.state.scope.get(name);

			if (binding && binding.scope !== context.state.scope) {
				context.state.expression.references.add(binding);
			}
		}
	}

	const parent = context.path.at(-1);
	context.next({
		...context.state,
		in_constructor:
			node.type === 'FunctionExpression' &&
			parent?.type === 'MethodDefinition' &&
			parent.kind === 'constructor',
		// we generally want to use scope.function_depth unless we specifically increased
		// that in state.function_depth (e.g. a derived)
		function_depth: Math.max(context.state.scope.function_depth, context.state.function_depth) + 1,
		expression: null
	});
}
