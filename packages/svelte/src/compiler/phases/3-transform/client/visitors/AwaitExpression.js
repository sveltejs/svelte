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
	if (
		dev &&
		!is_ignored(node, 'await_reactivity_loss') &&
		is_in_async_function(context.path, node, context.state.analysis.async_deriveds)
	) {
		// don't use b.await here, this way we preserve location information
		return b.call({ ...node, argument: b.call('$.track_reactivity_loss', argument) });
	}

	return argument === node.argument ? node : { ...node, argument };
}

/**
 * @param {AST.SvelteNode[]} path
 * @param {AST.SvelteNode} child
 * @param {Set<import('estree').CallExpression>} async_deriveds
 */
function is_in_async_function(path, child, async_deriveds) {
	let i = path.length;

	while (i--) {
		const parent = path[i];

		if (
			parent.type === 'FunctionDeclaration' ||
			parent.type === 'FunctionExpression' ||
			parent.type === 'ArrowFunctionExpression'
		) {
			return parent.async;
		}

		if (
			parent.type === 'VariableDeclaration' &&
			parent.declarations.some(
				(d) =>
					d.init?.type === 'CallExpression' &&
					d.init.arguments[0] === child &&
					async_deriveds.has(d.init)
			)
		) {
			return false;
		}

		// @ts-expect-error template nodes have metadata
		if (parent.metadata) {
			return false;
		}

		child = parent;
	}

	return false;
}
