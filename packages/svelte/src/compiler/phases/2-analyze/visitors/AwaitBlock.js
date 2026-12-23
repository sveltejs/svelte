/** @import { AST } from '#compiler' */
/** @import { Context } from '../types' */
import {
	validate_block_not_empty,
	validate_opening_tag,
	visit_block_pattern
} from './shared/utils.js';
import * as e from '../../../errors.js';
import * as w from '../../../warnings.js';
import { mark_subtree_dynamic } from './shared/fragment.js';
import { has_await_expression } from '../../../utils/ast.js';

/**
 * @param {AST.AwaitBlock} node
 * @param {Context} context
 */
export function AwaitBlock(node, context) {
	for (const pattern of [node.value, node.error]) {
		if (pattern && pattern.type !== 'Identifier' && has_await_expression(pattern)) {
			e.block_invalid_await(pattern);
		}
	}

	if (context.state.options.experimental.async) {
		w.await_block_deprecated(node);
	}

	validate_block_not_empty(node.pending, context);
	validate_block_not_empty(node.then, context);
	validate_block_not_empty(node.catch, context);

	if (context.state.analysis.runes) {
		validate_opening_tag(node, context.state, '#');

		if (node.value) {
			const start = /** @type {number} */ (node.value.start);
			const match = context.state.analysis.source
				.substring(start - 10, start)
				.match(/{(\s*):then\s+$/);

			if (match && match[1] !== '') {
				e.block_unexpected_character({ start: start - 10, end: start }, { character: ':' });
			}
		}

		if (node.error) {
			const start = /** @type {number} */ (node.error.start);
			const match = context.state.analysis.source
				.substring(start - 10, start)
				.match(/{(\s*):catch\s+$/);

			if (match && match[1] !== '') {
				e.block_unexpected_character({ start: start - 10, end: start }, { character: ':' });
			}
		}
	}

	mark_subtree_dynamic(context.path);

	context.visit(node.expression, { ...context.state, expression: node.metadata.expression });
	if (node.pending) context.visit(node.pending);
	if (node.value) visit_block_pattern(node.value, node.metadata.expression, context);
	if (node.then) context.visit(node.then);
	if (node.error) visit_block_pattern(node.error, node.metadata.expression, context);
	if (node.catch) context.visit(node.catch);
}
