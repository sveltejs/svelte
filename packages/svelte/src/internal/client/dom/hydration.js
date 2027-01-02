/** @import { TemplateNode } from '#client' */

import { COMMENT_NODE } from '#client/constants';
import {
	HYDRATION_END,
	HYDRATION_ERROR,
	HYDRATION_START,
	HYDRATION_START_ELSE,
	HYDRATION_START_FAILED
} from '../../../constants.js';
import * as w from '../warnings.js';
import { get_next_sibling, get_node_value, node_type, remove_node } from './operations.js';

/**
 * Use this variable to guard everything related to hydration code so it can be treeshaken out
 * if the user doesn't use the `hydrate` method and these code paths are therefore not needed.
 */
export let hydrating = false;

/** @param {boolean} value */
export function set_hydrating(value) {
	hydrating = value;
}

// A script or expression resuming after an `await` can still use the server's
// data even though we're no longer hydrating the DOM.
export let hydrating_data = false;

/** @param {boolean} value */
export function set_hydrating_data(value) {
	hydrating_data = value;
}

/**
 * The node that is currently being hydrated. This starts out as the first node inside the opening
 * <!--[--> comment, and updates each time a component calls `$.child(...)` or `$.sibling(...)`.
 * When entering a block (e.g. `{#if ...}`), `hydrate_node` is the block opening comment; by the
 * time we leave the block it is the closing comment, which serves as the block's anchor.
 * @type {TemplateNode}
 */
export let hydrate_node;

/** @param {TemplateNode | null} node */
export function set_hydrate_node(node) {
	if (node === null) {
		w.hydration_mismatch();
		throw HYDRATION_ERROR;
	}

	return (hydrate_node = node);
}

export function hydrate_next() {
	return set_hydrate_node(get_next_sibling(hydrate_node));
}

/** @param {TemplateNode} node */
export function reset(node) {
	if (!hydrating) return;

	// If the node has remaining siblings, something has gone wrong
	if (get_next_sibling(hydrate_node) !== null) {
		w.hydration_mismatch();
		throw HYDRATION_ERROR;
	}

	hydrate_node = node;
}

/**
 * @param {HTMLTemplateElement} template
 */
export function hydrate_template(template) {
	if (hydrating) {
		// @ts-expect-error TemplateNode doesn't include DocumentFragment, but it's actually fine
		hydrate_node = template.content;
	}
}

export function next(count = 1) {
	if (hydrating) {
		var i = count;
		var node = hydrate_node;

		while (i--) {
			node = /** @type {TemplateNode} */ (get_next_sibling(node));
		}

		hydrate_node = node;
	}
}

/**
 * Skips or removes (depending on {@link remove}) all nodes starting at `hydrate_node` up until the next hydration end comment
 * @param {boolean} remove
 */
export function skip_nodes(remove = true) {
	var depth = 0;
	/** @type {TemplateNode | null} */
	var node = hydrate_node;

	while (node !== null) {
		if (node_type(node) === COMMENT_NODE) {
			var data = get_node_value(node) ?? '';

			if (data === HYDRATION_END) {
				if (depth === 0) break;
				depth -= 1;
			} else if (
				data === HYDRATION_START ||
				data === HYDRATION_START_ELSE ||
				// "[?" followed by the serialized error, for failed boundaries
				data.startsWith(HYDRATION_START_FAILED) ||
				// "[1", "[2", etc. for if blocks
				(data[0] === '[' && !isNaN(Number(data.slice(1))))
			) {
				depth += 1;
			}
		}

		node = /** @type {TemplateNode | null} */ (get_next_sibling(node));
	}

	if (node === null) {
		w.hydration_mismatch();
		throw HYDRATION_ERROR;
	}

	// Confirm the block's end before removing nodes that may belong to something else.
	if (remove) {
		var current = hydrate_node;
		while (current !== node) {
			var next = /** @type {TemplateNode} */ (get_next_sibling(current));
			remove_node(current);
			current = next;
		}
	}

	return node;
}

/**
 *
 * @param {TemplateNode} node
 */
export function read_hydration_instruction(node) {
	if (!node || node_type(node) !== COMMENT_NODE) {
		w.hydration_mismatch();
		throw HYDRATION_ERROR;
	}

	return get_node_value(node) ?? '';
}
