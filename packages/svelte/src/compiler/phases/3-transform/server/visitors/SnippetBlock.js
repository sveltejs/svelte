/** @import { BlockStatement, Pattern } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { ComponentContext } from '../types.js' */
import { dev } from '../../../../state.js';
import * as b from '#compiler/builders';
import { create_child_block } from './shared/utils.js';

/**
 * @param {AST.SnippetBlock} node
 * @param {ComponentContext} context
 */
export function SnippetBlock(node, context) {
	let params = node.parameters.map((param) => /** @type {Pattern} */ (context.visit(param)));
	let body = /** @type {BlockStatement} */ (context.visit(node.body));

	if (node.metadata.parameters.has_blockers()) {
		// Defer destructuring itself, not just the body that reads the parameters.
		const args = b.id('$$args');
		const render = b.stmt(b.call(b.arrow(params, body), b.spread(args)));
		params = [b.rest(args)];
		body = b.block(create_child_block([render], node.metadata.parameters.blockers(), false));
	}

	const fn = b.function_declaration(node.expression, [b.id('$$renderer'), ...params], body);

	// @ts-expect-error - TODO remove this hack once $$render_inner for legacy bindings is gone
	fn.___snippet = true;

	const statements = node.metadata.can_hoist ? context.state.hoisted : context.state.init;

	if (dev) {
		fn.body.body.unshift(b.stmt(b.call('$.validate_snippet_args', b.id('$$renderer'))));
		statements.push(b.stmt(b.call('$.prevent_snippet_stringification', fn.id)));
	}

	statements.push(fn);
}
