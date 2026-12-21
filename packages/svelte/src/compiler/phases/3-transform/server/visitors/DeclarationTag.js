/** @import { Statement } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { ComponentContext } from '../types.js' */
import { build_async_declaration } from '../../shared/transform-async.js';

/**
 * @param {AST.DeclarationTag} node
 * @param {ComponentContext} context
 */
export function DeclarationTag(node, context) {
	const declaration = /** @type {Statement} */ (context.visit(node.declaration));

	if (
		node.metadata.promises_id &&
		node.declaration.type === 'VariableDeclaration' &&
		declaration.type === 'VariableDeclaration'
	) {
		context.state.init.push(...build_async_declaration(context, node.metadata, declaration));
	} else {
		context.state.init.push(declaration);
	}
}
