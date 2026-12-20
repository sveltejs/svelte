/** @import { CallExpression, Expression, MemberExpression } from 'estree' */
/** @import { Context } from '../types.js' */
import { is_derived_rune, is_state_rune } from '../../../../../utils.js';
import { dev, is_ignored } from '../../../../state.js';
import * as b from '#compiler/builders';
import { get_rune } from '../../../scope.js';
import { get_inspect_args } from '../../utils.js';

/**
 * @param {CallExpression} node
 * @param {Context} context
 */
export function CallExpression(node, context) {
	const rune = get_rune(node, context.state.scope);

	if (
		rune === '$host' ||
		rune === '$effect' ||
		rune === '$effect.pre' ||
		rune === '$inspect.trace'
	) {
		// we will only encounter `$effect` etc if they are top-level statements in the <script>
		// following an `await`, otherwise they are removed by the ExpressionStatement visitor
		return b.void0;
	}

	if (rune === '$effect.tracking') {
		return b.false;
	}

	if (rune === '$effect.root') {
		// ignore $effect.root() calls, just return a noop which mimics the cleanup function
		return b.arrow([], b.block([]));
	}

	if (rune === '$effect.pending') {
		return b.literal(0);
	}

	if (is_state_rune(rune)) {
		if (!node.arguments[0]) return b.void0;
		const value = /** @type {Expression} */ (context.visit(node.arguments[0]));
		const parent = context.path.at(-1);

		// `$state.deep(obj.method)()` must call the function without a receiver.
		if (
			(parent?.type === 'CallExpression' && parent.callee === node) ||
			(parent?.type === 'TaggedTemplateExpression' && parent.tag === node)
		) {
			return b.sequence([b.literal(0), value]);
		}

		return value;
	}

	if (is_derived_rune(rune)) {
		const fn = /** @type {Expression} */ (context.visit(node.arguments[0]));
		// Keep forward references lazy, even when the argument becomes a call like `source()`.
		return b.call('$.derived', rune !== '$derived.by' ? b.arrow([], fn) : fn);
	}

	if (rune === '$state.eager') {
		return context.visit(node.arguments[0]);
	}

	if (rune === '$state.snapshot') {
		return b.call(
			'$.snapshot',
			/** @type {Expression} */ (context.visit(node.arguments[0])),
			is_ignored(node, 'state_snapshot_uncloneable') && b.true
		);
	}

	if (rune === '$inspect' || rune === '$inspect().with') {
		if (!dev) return b.empty;

		const { args, inspector } = get_inspect_args(rune, node, context.visit);

		return rune === '$inspect'
			? b.call(inspector, b.literal('$inspect('), ...args, b.literal(')'))
			: b.call(inspector, b.literal('init'), ...args);
	}

	context.next();
}
