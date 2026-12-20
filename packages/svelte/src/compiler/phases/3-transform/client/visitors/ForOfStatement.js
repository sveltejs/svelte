/** @import { ForOfStatement } from 'estree' */
/** @import { Context } from '../types' */
import * as b from '#compiler/builders';
import { visit_for_of_statement } from '../../shared/assignments.js';
import { dev, is_ignored } from '../../../../state.js';

/**
 * @param {ForOfStatement} node
 * @param {Context} context
 */
export function ForOfStatement(node, context) {
	const loop = /** @type {ForOfStatement} */ (visit_for_of_statement(node, context) ?? node);

	if (
		node.await &&
		context.state.in_async &&
		dev &&
		!is_ignored(node, 'await_reactivity_loss') &&
		context.state.options.experimental.async
	) {
		return { ...loop, right: b.call('$.for_await_track_reactivity_loss', loop.right) };
	}

	return loop;
}
