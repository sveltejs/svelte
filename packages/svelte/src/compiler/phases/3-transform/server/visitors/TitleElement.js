/** @import { AST } from '#compiler' */
/** @import { ComponentContext } from '../types.js' */
import * as b from '#compiler/builders';
import { dev } from '../../../../state.js';
import { is_inspect_tag } from '../../../scope.js';
import { process_children, build_template } from './shared/utils.js';

/**
 * @param {AST.TitleElement} node
 * @param {ComponentContext} context
 */
export function TitleElement(node, context) {
	// title is guaranteed to contain only text/expression tag children
	/** @type {AST.SvelteNode[]} */
	const children = [];

	for (const child of node.fragment.nodes) {
		if (is_inspect_tag(child, context.state.scope)) {
			if (dev) {
				context.visit(child);
			}
		} else {
			children.push(child);
		}
	}

	const template = [b.literal('<title>')];
	process_children(children, {
		...context,
		state: { ...context.state, template }
	});
	template.push(b.literal('</title>'));

	context.state.template.push(
		b.stmt(
			b.call('$$renderer.title', b.arrow([b.id('$$renderer')], b.block(build_template(template))))
		)
	);
}
