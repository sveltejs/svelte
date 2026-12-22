/** @import { AssignmentPattern, BlockStatement, Identifier, Statement } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { ComponentContext } from '../types' */
import { dev, custom_renderer } from '../../../../state.js';
import { extract_paths_in_order } from '../../../../utils/ast.js';
import * as b from '#compiler/builders';
import { build_block_binding } from './shared/declarations.js';

/**
 * @param {AST.SnippetBlock} node
 * @param {ComponentContext} context
 */
export function SnippetBlock(node, context) {
	// TODO hoist where possible
	/** @type {(Identifier | AssignmentPattern)[]} */
	const args = [b.id('$$anchor')];

	/** @type {Statement[]} */
	const declarations = [];

	const transform = { ...context.state.transform };
	const child_state = { ...context.state, transform };

	for (let i = 0; i < node.parameters.length; i++) {
		const argument = node.parameters[i];

		if (!argument) continue;

		if (argument.type === 'Identifier') {
			args.push(b.assignment_pattern(argument, b.id('$.noop')));
			transform[argument.name] = { read: b.call };

			continue;
		}

		let arg_alias = `$$arg${i}`;
		args.push(b.id(arg_alias));

		const paths = extract_paths_in_order(
			argument,
			b.maybe_call(b.id(arg_alias)),
			context.state.scope
		);

		for (const path of paths) {
			build_block_binding(path, context, child_state, declarations);
		}
	}
	const block = /** @type {BlockStatement} */ (context.visit(node.body, child_state)).body;
	let body = b.block([...declarations, ...block]);

	if (node.metadata.parameters.has_blockers()) {
		const anchor = b.id('$$anchor');
		body = b.block([
			b.stmt(
				b.call(
					'$.async',
					anchor,
					node.metadata.parameters.blockers(),
					b.void0,
					b.arrow([anchor], body)
				)
			),
			b.stmt(b.call('$.next'))
		]);
	}

	if (dev) {
		body.body.unshift(b.stmt(b.call('$.validate_snippet_args', b.spread(b.id('arguments')))));
	}

	// in dev we use a FunctionExpression (not arrow function) so we can use `arguments`
	let snippet = dev
		? b.call('$.wrap_snippet', b.id(context.state.analysis.name), b.function(null, args, body))
		: b.arrow(args, body);

	// when custom renderers are enabled, snippets remember which renderer they were
	// compiled for (`null` for DOM) so that they can be rendered across renderers
	if (custom_renderer !== undefined) {
		snippet = b.call(
			'$.renderer_snippet',
			custom_renderer ? b.id('$renderer') : b.literal(null),
			snippet
		);
	}

	const declaration = b.const(node.expression, snippet);

	// Top-level snippets are hoisted so they can be referenced in the `<script>`
	if (context.path.length === 1 && context.path[0].type === 'Fragment') {
		if (node.metadata.can_hoist) {
			context.state.module_level_snippets.push(declaration);
		} else {
			context.state.instance_level_snippets.push(declaration);
		}
	} else {
		context.state.snippets.push(declaration);
	}
}
