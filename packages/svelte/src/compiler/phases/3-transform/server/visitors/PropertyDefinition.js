/** @import { Expression, PropertyDefinition } from 'estree' */
/** @import { Context } from '../types.js' */
import { is_derived_rune, is_state_rune } from '../../../../../utils.js';
import * as b from '#compiler/builders';
import { get_rune } from '../../../scope.js';

/**
 * @param {PropertyDefinition} node
 * @param {Context} context
 */
export function PropertyDefinition(node, context) {
	if (context.state.analysis.runes && node.value != null && node.value.type === 'CallExpression') {
		const rune = get_rune(node.value, context.state.scope);

		if (is_state_rune(rune)) {
			return {
				...node,
				value:
					node.value.arguments.length === 0
						? null
						: /** @type {Expression} */ (context.visit(node.value.arguments[0]))
			};
		}

		if (is_derived_rune(rune)) {
			const fn = /** @type {Expression} */ (context.visit(node.value.arguments[0]));
			return {
				...node,
				value:
					node.value.arguments.length === 0
						? null
						: b.call('$.derived', rune !== '$derived.by' ? b.thunk(fn) : fn)
			};
		}
	}

	context.next();
}
