/** @import { Expression, PropertyDefinition } from 'estree' */
/** @import { Context } from '../types.js' */
import { is_state_rune } from '../../../../../utils.js';
import { get_rune } from '../../../scope.js';

/**
 * @param {PropertyDefinition} node
 * @param {Context} context
 */
export function PropertyDefinition(node, context) {
	if (
		context.state.analysis.runes &&
		!node.static &&
		node.value?.type === 'CallExpression' &&
		is_state_rune(get_rune(node.value, context.state.scope))
	) {
		return {
			...node,
			value:
				node.value.arguments.length === 0
					? null
					: /** @type {Expression} */ (context.visit(node.value.arguments[0]))
		};
	}

	context.next();
}
