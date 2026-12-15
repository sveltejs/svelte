/** @import { ImportDeclaration } from 'estree' */
/** @import { Context } from '../types' */
import * as e from '../../../errors.js';
import * as w from '../../../warnings.js';

/**
 * @param {ImportDeclaration} node
 * @param {Context} context
 */
export function ImportDeclaration(node, context) {
	const source = /** @type {string} */ (node.source.value);

	if (context.state.analysis.runes && source.startsWith('svelte/internal')) {
		e.import_svelte_internal_forbidden(node);
	}

	if (source !== 'svelte') return;

	for (const specifier of node.specifiers) {
		if (specifier.type !== 'ImportSpecifier') continue;

		const { imported } = specifier;
		const name = imported.type === 'Identifier' ? imported.name : imported.value;

		if (name === 'createEventDispatcher') {
			w.event_dispatcher_deprecated(specifier);
		}

		if (
			context.state.analysis.runes &&
			imported.type === 'Identifier' &&
			(name === 'beforeUpdate' || name === 'afterUpdate')
		) {
			e.runes_mode_invalid_import(specifier, name);
		}
	}
}
