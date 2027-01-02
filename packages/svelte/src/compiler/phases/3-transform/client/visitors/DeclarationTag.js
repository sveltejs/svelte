/** @import { Statement } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { ComponentContext } from '../types' */
import { add_state_transformers } from './shared/declarations.js';
import { build_async_declaration } from '../../shared/transform-async.js';

/**
 * @param {AST.DeclarationTag} node
 * @param {ComponentContext} context
 */
export function DeclarationTag(node, context) {
	// register the transformers _before_ visiting the declaration, so that
	// later declarators can reference earlier ones (e.g. `{let a = $state(0), b = $derived(a * 2)}`)
	add_state_transformers(context);
	const declaration = /** @type {Statement | undefined} */ (context.visit(node.declaration));

	if (
		node.metadata.promises_id &&
		node.declaration.type === 'VariableDeclaration' &&
		declaration?.type === 'VariableDeclaration'
	) {
		context.state.consts.push(...build_async_declaration(context, node.metadata, declaration));
	} else {
		context.state.consts.push(declaration ?? node.declaration);
	}
}
