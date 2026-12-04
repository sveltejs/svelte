/** @import { AwaitExpression, Expression } from 'estree' */
/** @import { Context } from '../types' */
import { dev, is_ignored } from '../../../../state.js';
import * as b from '../../../../utils/builders.js';

/**
 * @param {AwaitExpression} node
 * @param {Context} context
 */
export function AwaitExpression(node, context) {
	const argument = /** @type {Expression} */ (context.visit(node.argument));

	// in dev, note which values are read inside a reactive expression,
	// but don't track them (if this await needs to preserve context, `pickle_awaits`
	// will replace `$.track_reactivity_loss` with `$.save`)
	if (dev && !is_ignored(node, 'await_reactivity_loss')) {
		// don't use b.await here, this way we preserve location information
		return b.call({ ...node, argument: b.call('$.track_reactivity_loss', argument) });
	}

	return argument === node.argument ? node : { ...node, argument };
}
