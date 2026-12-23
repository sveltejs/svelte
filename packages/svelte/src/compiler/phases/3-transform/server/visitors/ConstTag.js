/** @import { Expression, Pattern } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { ComponentContext } from '../types.js' */
import * as b from '#compiler/builders';
import { build_async_declaration } from '../../shared/transform-async.js';

/**
 * @param {AST.ConstTag} node
 * @param {ComponentContext} context
 */
export function ConstTag(node, context) {
	const declaration = node.declaration.declarations[0];
	const id = /** @type {Pattern} */ (context.visit(declaration.id));
	const init = /** @type {Expression} */ (context.visit(declaration.init));

	if (node.metadata.promises_id) {
		context.state.init.push(...build_async_declaration(context, node.metadata, b.const(id, init)));
	} else {
		context.state.init.push(b.const(id, init));
	}
}
