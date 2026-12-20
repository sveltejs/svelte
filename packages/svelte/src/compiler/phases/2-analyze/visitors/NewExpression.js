/** @import { NewExpression } from 'estree' */
/** @import { Context } from '../types' */
import * as w from '../../../warnings.js';

/**
 * @param {NewExpression} node
 * @param {Context} context
 */
export function NewExpression(node, context) {
	if (node.callee.type === 'ClassExpression' && context.state.scope.function_depth > 0) {
		w.perf_avoid_inline_class(node);
	}

	// Warn on `new Component({ target: ... })` for default imports from `.svelte` files.
	if (
		node.callee.type === 'Identifier' &&
		node.arguments.length === 1 &&
		node.arguments[0].type === 'ObjectExpression' &&
		node.arguments[0].properties.some(
			(p) => p.type === 'Property' && p.key.type === 'Identifier' && p.key.name === 'target'
		)
	) {
		const binding = context.state.scope.get(node.callee.name);
		const declaration = binding?.initial;

		if (
			declaration?.type === 'ImportDeclaration' &&
			/** @type {string} */ (declaration.source.value).endsWith('.svelte') &&
			declaration.specifiers.some(
				(s) => s.type === 'ImportDefaultSpecifier' && s.local === binding?.node
			)
		) {
			w.legacy_component_creation(node);
		}
	}

	context.state.analysis.needs_context = true;

	context.next();
}
