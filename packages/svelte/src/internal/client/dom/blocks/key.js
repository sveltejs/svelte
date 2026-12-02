/** @import { TemplateNode } from '#client' */
import { is_runes } from '../../context.js';
import { block, teardown } from '../../reactivity/effects.js';
import { hydrate_next, hydrating } from '../hydration.js';
import { BranchManager } from './branches.js';

const NAN = Symbol('NaN');

/**
 * @template V
 * @param {TemplateNode} node
 * @param {() => V} get_key
 * @param {(anchor: Node) => TemplateNode | void} render_fn
 * @param {boolean} [multiple]
 * @returns {void}
 */
export function key(node, get_key, render_fn, multiple = false) {
	if (hydrating) {
		hydrate_next();
	}

	var branches = new BranchManager(node);

	var legacy = !is_runes();

	// Keep tuples for as long as their branches exist, including offscreen and outroing branches.
	/** @type {Set<unknown[]> | null} */
	const tuples = multiple ? new Set() : null;

	block(() => {
		var key = get_key();

		if (tuples !== null) {
			var values = /** @type {unknown[]} */ (key);

			for (var tuple of tuples) {
				if (
					values.every((value, i) => {
						if (legacy && value !== null && typeof value === 'object') return false;
						return value === tuple[i] || (value !== value && tuple[i] !== tuple[i]);
					})
				) {
					values = tuple;
					break;
				}
			}

			branches.ensure(values, (anchor) => {
				tuples.add(values);
				teardown(() => tuples.delete(values));
				return render_fn(anchor);
			});
			return;
		}

		// NaN !== NaN, hence we do this workaround to not trigger remounts unnecessarily
		if (key !== key) {
			key = /** @type {any} */ (NAN);
		}

		// key blocks in Svelte <5 had stupid semantics
		if (legacy && key !== null && typeof key === 'object') {
			key = /** @type {V} */ ({});
		}

		branches.ensure(key, render_fn);
	});
}
