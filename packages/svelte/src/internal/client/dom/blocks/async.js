/** @import { Effect, TemplateNode, Value } from '#client' */
/** @import { Blocker } from '../../reactivity/async.js' */
import { HYDRATION_ERROR } from '../../../../constants.js';
import { component_context } from '../../context.js';
import { capture, flatten } from '../../reactivity/async.js';
import { destroy_effect_children } from '../../reactivity/effects.js';
import { active_effect, get } from '../../runtime.js';
import {
	hydrate_next,
	hydrate_node,
	hydrating,
	set_hydrate_node,
	set_hydrating,
	skip_nodes
} from '../hydration.js';
import { get_last_child } from '../operations.js';
import { append, assign_nodes, comment } from '../template.js';

/**
 * @param {TemplateNode} node
 * @param {Blocker[]} blockers
 * @param {Array<() => Promise<any>>} expressions
 * @param {(anchor: TemplateNode, ...deriveds: Value[]) => void} fn
 */
export function async(node, blockers = [], expressions = [], fn) {
	var was_hydrating = hydrating;
	var end = null;

	if (was_hydrating) {
		var start = hydrate_node;
		hydrate_next();
		end = skip_nodes(false);

		// Necessary if this wraps the sole child of a block, else end marker can be wrong.
		// Use our own opening marker, not `node`, which may belong to the enclosing block.
		assign_nodes(start, end);
	}

	if (expressions.length === 0 && blockers.every((b) => b.settled)) {
		fn(node);

		// This is necessary because it is not guaranteed that the render function will
		// advance the hydration node to $.async's end marker: it may stop at an inner
		// block's end marker (in case of an inner if block for example), but it also may
		// stop at the correct $.async end marker (in case of component child) - hence
		// we can't just use hydrate_next()
		// TODO this feels indicative of a bug elsewhere; ideally we wouldn't need
		// to double-traverse in the already-resolved case
		if (was_hydrating) {
			set_hydrate_node(end);
		}

		return;
	}

	if (was_hydrating) {
		var previous_hydrate_node = hydrate_node;
		set_hydrate_node(end);
	} else if (/** @type {Effect} */ (active_effect).nodes === null) {
		// A standalone async child renders in its own effect. Give its parent a
		// stable range, and an insertion point that moves with it before it resolves.
		var fragment = /** @type {DocumentFragment} */ (comment());
		var anchor = /** @type {TemplateNode} */ (get_last_child(fragment));
		append(node, fragment);
		node = anchor;
	}

	flatten(blockers, [], expressions, (values) => {
		// get values eagerly to avoid creating blocks if they reject
		for (const d of values) get(d);

		if (!was_hydrating) {
			fn(node, ...values);
			return;
		}

		var restore = capture();
		var parent = /** @type {Effect} */ (active_effect);
		var last = parent.last;

		// Once DOM hydration resumes, `hydrating` alone determines whether to reuse
		// server data, so blocks can turn it off when recovering from a mismatch.
		if (component_context?.h) component_context.h = false;
		set_hydrating(true);
		set_hydrate_node(previous_hydrate_node);

		try {
			fn(node, ...values);
			return;
		} catch (error) {
			if (error !== HYDRATION_ERROR) throw error;
		} finally {
			set_hydrating(false);
		}

		// `hydrate` can only recover synchronously. Undo the interrupted render
		// and mount just this block with the original component context.
		restore(null);
		destroy_effect_children(parent, false, last);
		set_hydrate_node(previous_hydrate_node);
		fn(skip_nodes(), ...values);
	});
}
