/** @import { Expression } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { ComponentContext } from '../types.js' */
import { unwrap_optional } from '../../../../utils/ast.js';
import { dev } from '../../../../state.js';
import * as b from '#compiler/builders';
import { empty_comment, PromiseOptimiser } from './shared/utils.js';

/**
 * @param {AST.RenderTag} node
 * @param {ComponentContext} context
 */
export function RenderTag(node, context) {
	const optimiser = new PromiseOptimiser();

	const callee = unwrap_optional(node.expression).callee;
	const raw_args = unwrap_optional(node.expression).arguments;

	let snippet_function = optimiser.transform(
		/** @type {Expression} */ (context.visit(callee)),
		node.metadata.expression
	);

	if (dev && node.metadata.dynamic) {
		snippet_function = b.call(
			'$.validate_snippet',
			snippet_function,
			node.expression.type === 'ChainExpression' && b.true
		);
	}

	const snippet_args = raw_args.map((arg, i) => {
		return optimiser.transform(
			/** @type {Expression} */ (context.visit(arg)),
			node.metadata.arguments[i]
		);
	});

	let statement = b.stmt(
		(node.expression.type === 'CallExpression' ? b.call : b.maybe_call)(
			snippet_function,
			b.id('$$renderer'),
			...snippet_args
		)
	);

	context.state.template.push(...optimiser.render_block([statement]));

	// If the render tag is wrapped in $.async, that $.async call already contains surrounding markers,
	// so we don't need to (or rather must not, to avoid hydration mismatches) add our own.
	if (!optimiser.is_async() && !context.state.is_standalone) {
		context.state.template.push(empty_comment);
	}
}
