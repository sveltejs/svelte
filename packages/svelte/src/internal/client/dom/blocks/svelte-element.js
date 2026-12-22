/** @import { Effect, EffectNodes, TemplateNode } from '#client' */
import { FILENAME, NAMESPACE_HTML, NAMESPACE_SVG } from '../../../../constants.js';
import {
	hydrate_next,
	hydrate_node,
	hydrating,
	set_hydrate_node,
	set_hydrating
} from '../hydration.js';
import {
	create_element,
	create_anchor,
	get_first_child,
	append_child,
	create_comment,
	insert_before,
	node_type,
	remove_node
} from '../operations.js';
import { block, teardown } from '../../reactivity/effects.js';
import { set_should_intro } from '../../render.js';
import { active_effect } from '../../runtime.js';
import { component_context } from '../../context.js';
import { DEV } from 'esm-env';
import { EFFECT_TRANSPARENT, ELEMENT_NODE } from '#client/constants';
import { assign_nodes } from '../template.js';
import { is_raw_text_element } from '../../../../utils.js';
import { remove_textarea_child } from '../elements/misc.js';
import { BranchManager } from './branches.js';
import { set_animation_effect_override } from '../elements/transitions.js';
import { set_dev_metadata } from '../../dev/elements.js';
import { current_renderer } from '../../custom-renderer/state.js';
import { get_prototype_of } from '../../../shared/utils.js';
import * as w from '../../warnings.js';

/**
 * @param {Comment | Element} node
 * @param {() => string} get_tag
 * @param {boolean} is_svg
 * @param {undefined | ((element: Element, anchor: Node | null) => void)} render_fn,
 * @param {undefined | (() => string)} get_namespace
 * @param {undefined | [number, number]} location
 * @param {boolean} [rebuild_textarea]
 * @returns {void}
 */
export function element(
	node,
	get_tag,
	is_svg,
	render_fn,
	get_namespace,
	location,
	rebuild_textarea = false
) {
	let was_hydrating = hydrating;

	if (hydrating) {
		hydrate_next();
	}

	var filename = DEV && location && component_context?.function[FILENAME];

	/** @type {null | Element} */
	var element = null;

	if (hydrating && node_type(hydrate_node) === ELEMENT_NODE) {
		element = /** @type {Element} */ (hydrate_node);
		hydrate_next();
	}

	var anchor = /** @type {TemplateNode} */ (hydrating ? hydrate_node : node);

	/**
	 * We track this so we can set it when changing the element, allowing any
	 * `animate:` directive to bind itself to the correct block
	 */
	var parent_effect = /** @type {Effect} */ (active_effect);

	var branches = new BranchManager(anchor, false);

	block(() => {
		const next_tag = get_tag() || null;
		var ns = get_namespace
			? get_namespace()
			: is_svg || next_tag === 'svg'
				? NAMESPACE_SVG
				: undefined;

		if (next_tag === null) {
			branches.ensure(null, null);
			set_should_intro(true);
			return;
		}

		branches.ensure(next_tag, (anchor) => {
			if (next_tag) {
				var is_hydrating = hydrating;
				element = hydrating ? /** @type {Element} */ (element) : create_element(next_tag, ns);

				if (DEV && location) {
					set_dev_metadata(element, {
						file: filename,
						line: location[0],
						column: location[1]
					});
				}

				// Check what we would create on the client, even when hydrating an SVG element
				// parsed by the browser. Names that are also valid HTML (like `a`) are ambiguous.
				// Probe SVG first to avoid instantiating HTML custom elements a second time.
				if (
					DEV &&
					!current_renderer &&
					(ns == null || ns === NAMESPACE_HTML) &&
					is_svg_tag(next_tag) &&
					create_element(next_tag) instanceof HTMLUnknownElement
				) {
					w.svelte_element_invalid_namespace({ tag: next_tag });
				}

				assign_nodes(element, element);

				if (render_fn) {
					var tmp_comment = null;

					if (
						hydrating &&
						rebuild_textarea &&
						next_tag === 'textarea' &&
						!current_renderer &&
						element.namespaceURI === NAMESPACE_HTML
					) {
						// The SSR text can be a temporary current value rather than the
						// default. Rebuild the contents as on mount, keeping the element.
						remove_textarea_child(/** @type {HTMLTextAreaElement} */ (element));
						set_hydrating(false);
					} else if (hydrating && is_raw_text_element(next_tag)) {
						// prevent hydration glitches (code just below expects an anchor)
						append_child(element, (tmp_comment = create_comment('')));
					}

					// If hydrating, use the existing ssr comment as the anchor so that the
					// inner open and close methods can pick up the existing nodes correctly
					var child_anchor = hydrating
						? get_first_child(element)
						: /** @type {Text} */ (append_child(element, create_anchor()));

					if (hydrating) {
						if (child_anchor === null) {
							set_hydrating(false);
						} else {
							set_hydrate_node(child_anchor);
						}
					}

					set_animation_effect_override(parent_effect);

					// `child_anchor` is undefined if this is a void element, but we still
					// need to call `render_fn` in order to run actions etc. If the element
					// contains children, it's a user error (which is warned on elsewhere)
					// and the DOM will be silently discarded
					render_fn(element, child_anchor);
					if (tmp_comment) {
						remove_node(tmp_comment);
					}
					set_animation_effect_override(null);
				}

				// we do this after calling `render_fn` so that child effects don't override `nodes.end`
				/** @type {Effect & { nodes: EffectNodes }} */ (active_effect).nodes.end = element;

				// we only move the node if we are not hydrating since a claimed element is already in place
				if (!is_hydrating) insert_before(anchor, element);
			}

			if (hydrating) {
				set_hydrate_node(anchor);
			}
		});

		// revert to the default state after the effect has been created
		set_should_intro(true);

		return () => {
			if (next_tag) {
				// if we're in this callback because we're re-running the effect,
				// disable intros (unless no element is currently displayed)
				set_should_intro(false);
			}
		};
	}, EFFECT_TRANSPARENT);

	teardown(() => {
		set_should_intro(true);
	});

	if (was_hydrating) {
		set_hydrating(true);
		set_hydrate_node(anchor);
	}
}

/** @param {string} tag */
function is_svg_tag(tag) {
	try {
		return get_prototype_of(create_element(tag, NAMESPACE_SVG)) !== SVGElement.prototype;
	} catch {
		// Names like `xmlns` are valid HTML names but invalid SVG qualified names.
		return false;
	}
}
