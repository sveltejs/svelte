/** @import { AwaitExpression, Expression } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { Context } from '../types' */
import { dev, is_ignored } from '../../../../state.js';
import * as b from '../../../../utils/builders.js';

/**
 * @param {AwaitExpression} node
 * @param {Context} context
 */
export function AwaitExpression(node, context) {
	const argument = /** @type {Expression} */ (context.visit(node.argument));

	// in dev, track reactivity loss for awaits inside async functions
	// (template expressions and `$derived(...)` preserve reactivity via `$.save`)
	if (dev && context.state.in_async && !is_ignored(node, 'await_reactivity_loss')) {
		// don't use b.await here, this way we preserve location information
		return b.call({ ...node, argument: b.call('$.track_reactivity_loss', argument) });
	}

	return argument === node.argument ? node : { ...node, argument };
}
