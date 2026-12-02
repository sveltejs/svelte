/** @import { AST } from '#compiler' */
/** @import { ComponentContext } from '../types.js' */
import * as b from '#compiler/builders';
import { remove_inspect_tags } from '../../utils.js';
import { process_children, build_template } from './shared/utils.js';

/**
 * @param {AST.TitleElement} node
 * @param {ComponentContext} context
 */
export function TitleElement(node, context) {
	// title is guaranteed to contain only text/expression tag children
	const template = [b.literal('<title>')];
	process_children(remove_inspect_tags(node.fragment.nodes, context.state.scope), {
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
