/** @import { ArrayExpression, Expression, ExpressionStatement, Identifier, MemberExpression, ObjectExpression, Statement } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { ComponentClientTransformState, ComponentContext } from '../types' */
/** @import { Scope } from '../../../scope' */
import {
	cannot_be_set_statically,
	is_dom_property,
	is_load_error_element
} from '../../../../../utils.js';
import { is_ignored, custom_renderer } from '../../../../state.js';
import {
	get_attribute_chunks,
	is_event_attribute,
	is_text_attribute
} from '../../../../utils/ast.js';
import * as b from '#compiler/builders';
import { binding_listens_to } from '../../../bindings.js';
import { is_custom_element_node, is_customizable_select_element } from '../../../nodes.js';
import { regex_starts_with_newline } from '../../../patterns.js';
import { clean_nodes, determine_namespace_for_children } from '../../utils.js';
import { build_getter, get_transform } from '../utils.js';
import {
	get_attribute_name,
	build_attribute_value,
	build_attribute_effect,
	build_set_class,
	build_set_style
} from './shared/element.js';
import { process_children, is_static_element } from './shared/fragment.js';
import { build_render_statement, build_template_chunk, Memoizer } from './shared/utils.js';
import { visit_event_attribute } from './shared/events.js';
import { Template } from '../transform-template/template.js';
import {
	build_hydration_locations_statement,
	transform_template
} from '../transform-template/index.js';
import { TEMPLATE_FRAGMENT } from '../../../../../constants.js';

/**
 * @param {AST.RegularElement} node
 * @param {ComponentContext} context
 */
export function RegularElement(node, context) {
	const is_html =
		context.state.metadata.namespace === 'html' && node.name !== 'svg' && !custom_renderer;
	const name = is_html ? node.name.toLowerCase() : node.name;
	context.state.template.push_element(name, node.start, is_html);

	if (name === 'noscript') {
		context.state.template.pop_element();
		return;
	}

	// we never treat elements as custom element in custom renderers, since we don't want to apply special handling to them (e.g. class merging)
	const is_custom_element = is_custom_element_node(node) && !custom_renderer;

	context.state.template.contains_script_tag ||= name === 'script';

	/** @type {Array<AST.Attribute | AST.SpreadAttribute>} */
	const attributes = [];

	/** @type {AST.ClassDirective[]} */
	const class_directives = [];

	/** @type {AST.StyleDirective[]} */
	const style_directives = [];

	/** @type {Array<AST.AnimateDirective | AST.BindDirective | AST.OnDirective | AST.TransitionDirective | AST.UseDirective | AST.AttachTag>} */
	const other_directives = [];

	/** @type {ExpressionStatement[]} */
	const lets = [];

	/** @type {Map<string, AST.Attribute>} */
	const lookup = new Map();

	/** @type {Map<string, AST.BindDirective>} */
	const bindings = new Map();

	let has_spread = node.metadata.has_spread;
	let has_use = false;
	let async_multiple = false;
	let should_remove_defaults = false;

	for (const attribute of node.attributes) {
		switch (attribute.type) {
			case 'AnimateDirective':
				other_directives.push(attribute);
				break;

			case 'Attribute':
				// `is` attributes need to be part of the template, otherwise they break
				if (attribute.name === 'is' && context.state.metadata.namespace === 'html') {
					const { value } = build_attribute_value(attribute.value, context);

					if (value.type === 'Literal' && typeof value.value === 'string') {
						context.state.template.set_prop('is', value.value);
						continue;
					}
				}

				attributes.push(attribute);
				lookup.set(attribute.name, attribute);
				break;

			case 'BindDirective':
				bindings.set(attribute.name, attribute);
				other_directives.push(attribute);
				break;

			case 'ClassDirective':
				class_directives.push(attribute);
				break;

			case 'LetDirective':
				// visit let directives before everything else, to set state
				context.visit(attribute, { ...context.state, let_directives: lets });
				break;

			case 'OnDirective':
				other_directives.push(attribute);
				break;

			case 'SpreadAttribute':
				attributes.push(attribute);
				break;

			case 'StyleDirective':
				style_directives.push(attribute);
				break;

			case 'TransitionDirective':
				other_directives.push(attribute);
				break;

			case 'UseDirective':
				has_use = true;
				other_directives.push(attribute);
				break;

			case 'AttachTag':
				other_directives.push(attribute);
				break;
		}
	}

	/** @type {typeof state} */
	const element_state = { ...context.state, init: [], after_update: [] };

	for (const attribute of other_directives) {
		if (attribute.type === 'OnDirective') {
			const handler = /** @type {Expression} */ (context.visit(attribute));

			if (has_use) {
				element_state.init.push(b.stmt(b.call('$.effect', b.thunk(handler))));
			} else {
				element_state.after_update.push(b.stmt(handler));
			}
		} else {
			context.visit(attribute, element_state);
		}
	}

	if (name === 'input') {
		const has_value_attribute = attributes.some(
			(attribute) =>
				attribute.type === 'Attribute' &&
				(attribute.name === 'value' || attribute.name === 'checked') &&
				!is_text_attribute(attribute)
		);
		const has_default_value_attribute = attributes.some(
			(attribute) =>
				attribute.type === 'Attribute' &&
				(attribute.name === 'defaultValue' || attribute.name === 'defaultChecked')
		);
		if (
			!has_default_value_attribute &&
			(has_spread ||
				bindings.has('value') ||
				bindings.has('checked') ||
				bindings.has('group') ||
				(!bindings.has('group') && has_value_attribute))
		) {
			if (has_spread) {
				// remove_input_defaults will be called inside set_attributes
				should_remove_defaults = true;
			} else {
				context.state.init.push(b.stmt(b.call('$.remove_input_defaults', context.state.node)));
			}
		}
	}

	if (name === 'textarea') {
		const attribute = lookup.get('value') ?? lookup.get('checked');
		const needs_content_reset = attribute && !is_text_attribute(attribute);

		if (has_spread || bindings.has('value') || needs_content_reset) {
			context.state.init.push(b.stmt(b.call('$.remove_textarea_child', context.state.node)));
		}
	}

	// Let bindings first, they can be used on attributes and `{@const}` declarations
	context.state.let_directives.push(...lets);

	const node_id = context.state.node;

	/** If true, needs `__value` for inputs */
	const needs_special_value_handling =
		!custom_renderer &&
		(name === 'option' || name === 'select' || bindings.has('group') || bindings.has('checked'));

	if (has_spread) {
		if (is_html && name === 'select') {
			// A spread can contain `multiple` — see build_isolated_attribute_update.
			context.state.template.set_prop('multiple', '');
		}

		build_attribute_effect(
			attributes,
			class_directives,
			style_directives,
			context,
			node,
			node_id,
			should_remove_defaults
		);
	} else {
		for (const attribute of /** @type {AST.Attribute[]} */ (attributes)) {
			if (is_event_attribute(attribute)) {
				const event_name = attribute.name.slice(2);

				// With an action the bindings are deferred until after the action has run
				const bound =
					!has_use &&
					!attribute.metadata.delegated &&
					[...bindings.keys()].some((name) => binding_listens_to(name, event_name));

				visit_event_attribute(attribute, context, bound);
				continue;
			}

			if (needs_special_value_handling && attribute.name === 'value') {
				continue;
			}

			// `<select defaultValue>` needs the options to exist before it can mark one
			// as selected, so it is handled after the children, alongside `value`
			if (
				!custom_renderer &&
				node.name === 'select' &&
				get_attribute_name(node, attribute) === 'defaultValue'
			) {
				continue;
			}

			const name = get_attribute_name(node, attribute);

			if (
				!is_custom_element &&
				!cannot_be_set_statically(attribute.name) &&
				(name !== 'value' || node.name !== 'textarea') &&
				(attribute.value === true || is_text_attribute(attribute)) &&
				(name !== 'class' || class_directives.length === 0) &&
				(name !== 'style' || style_directives.length === 0)
			) {
				let value = is_text_attribute(attribute) ? attribute.value[0].data : true;

				if (name === 'class' && node.metadata.scoped && context.state.analysis.css.hash) {
					if (value === true || value === '') {
						value = context.state.analysis.css.hash;
					} else {
						value += ' ' + context.state.analysis.css.hash;
					}
				}

				if (name !== 'class' || value) {
					context.state.template.set_prop(attribute.name, value === true ? '' : value);
				}
			} else if (name === 'autofocus' && !custom_renderer) {
				let { value } = build_attribute_value(attribute.value, context);
				context.state.init.push(b.stmt(b.call('$.autofocus', node_id, value)));
			} else if (name === 'class') {
				build_set_class(node, node_id, attribute, class_directives, context, is_html);
			} else if (name === 'style') {
				build_set_style(node_id, attribute, style_directives, context);
			} else if (is_custom_element || (is_html && node.name === 'select' && name === 'multiple')) {
				async_multiple = build_isolated_attribute_update(
					node_id,
					attribute,
					context,
					is_custom_element
				);
			} else {
				const { value, has_state } = build_attribute_value(
					attribute.value,
					context,
					(value, metadata) => context.state.memoizer.add(value, metadata)
				);

				const update = build_element_attribute_update(node, node_id, name, value, attributes);

				(has_state ? context.state.update : context.state.init).push(b.stmt(update));
			}
		}
	}

	if (
		is_load_error_element(name) &&
		(has_spread || has_use || lookup.has('onload') || lookup.has('onerror'))
	) {
		context.state.after_update.push(b.stmt(b.call('$.replay_events', node_id)));
	}

	const metadata = {
		...context.state.metadata,
		namespace: determine_namespace_for_children(node, context.state.metadata.namespace)
	};

	if (bindings.has('innerHTML') || bindings.has('innerText') || bindings.has('textContent')) {
		const contenteditable = lookup.get('contenteditable');

		if (
			contenteditable &&
			(contenteditable.value === true ||
				(is_text_attribute(contenteditable) && contenteditable.value[0].data === 'true'))
		) {
			metadata.bound_contenteditable = true;
		}
	}

	const scope = /** @type {Scope} */ (context.state.scopes.get(node.fragment));

	/** @type {ComponentClientTransformState} */
	const state = {
		...context.state,
		metadata,
		scope,
		transform: get_transform(scope, context.state),
		preserve_whitespace: context.state.preserve_whitespace || name === 'pre' || name === 'textarea'
	};

	const { hoisted, trimmed } = clean_nodes(
		node,
		node.fragment.nodes,
		context.path,
		state.metadata.namespace,
		state,
		// the parser leaves the text of a `<style>` undecoded, and checks the name as written
		name === 'script' || node.name === 'style' || state.preserve_whitespace,
		state.options.preserveComments
	);

	// browsers ignore a newline immediately after `<pre>` when parsing HTML, but
	// not when the text is set programmatically, so we need to strip it ourselves
	if (!custom_renderer && name === 'pre' && trimmed[0]?.type === 'Text') {
		const first_non_text = trimmed.find((node) => node.type !== 'Text');

		if (first_non_text?.type === 'ExpressionTag') {
			trimmed[0] = {
				...trimmed[0],
				raw: trimmed[0].raw.replace(regex_starts_with_newline, ''),
				data: trimmed[0].data.replace(regex_starts_with_newline, '')
			};
		}
	}

	const has_declarations = !node.fragment.metadata.transparent;
	const needs_block =
		has_declarations || node.fragment.nodes.some((node) => node.type === 'SnippetBlock');

	/** @type {typeof state} */
	const child_state = {
		...state,
		init: [],
		update: [],
		after_update: [],
		snippets: [],
		consts: has_declarations ? [] : state.consts,
		async_consts: has_declarations ? undefined : state.async_consts,
		// Separate template effects must not evaluate the parent's expressions again.
		memoizer: needs_block ? new Memoizer() : state.memoizer
	};

	for (const node of hoisted) {
		context.visit(node, child_state);
	}

	// special case — if an element that only contains text, we don't need
	// to descend into it if the text is non-reactive
	// in the rare case that we have static text that can't be inlined
	// (e.g. `<span>{location}</span>`), set `textContent` programmatically
	// (custom renderers have no `textContent` — the regular path below creates a text node
	// and updates it via the renderer instead)
	const text_only =
		!custom_renderer &&
		trimmed.every((node) => node.type === 'Text' || node.type === 'ExpressionTag') &&
		trimmed.some((node) => node.type === 'ExpressionTag');

	const use_text_content =
		text_only &&
		trimmed.every(
			(node) =>
				node.type === 'Text' ||
				(!node.metadata.expression.has_state &&
					!node.metadata.expression.has_await &&
					!node.metadata.expression.has_blockers())
		);

	const synthetic_value_node =
		needs_special_value_handling && !has_spread ? node.metadata.synthetic_value_node : null;

	if (synthetic_value_node) {
		// this node is an `option` that doesn't have a `value` attribute, but has a single-expression
		// child, so we treat the value of that expression as the value of the option. The value is
		// assigned where the text is set, so that the expression is only evaluated once
		const { bound_contenteditable } = child_state.metadata;

		// the text of a bound contenteditable is only set once, outside of any effect,
		// so its expressions are not memoized: there is no effect to declare them
		const { value, has_state } = build_attribute_value(
			[synthetic_value_node],
			{ ...context, state: child_state },
			(value, metadata) =>
				bound_contenteditable ? value : child_state.memoizer.add(value, metadata)
		);

		const assignment = b.assignment('=', b.member(node_id, '__value'), value);

		if (has_state && !bound_contenteditable) {
			const text_id = b.id(child_state.scope.generate('text'));

			child_state.template.push_text([{ type: 'Text', data: ' ', raw: ' ', start: -1, end: -1 }]);
			child_state.init.push(b.var(text_id, b.call('$.only_child', node_id, b.true)));
			child_state.update.push(b.stmt(b.call('$.set_text', text_id, assignment)));
		} else {
			child_state.init.push(
				b.stmt(b.assignment('=', b.member(node_id, 'textContent'), assignment))
			);
		}
	} else if (use_text_content) {
		const { value } = build_template_chunk(trimmed, context, child_state);
		const empty_string = value.type === 'Literal' && value.value === '';

		if (!empty_string) {
			child_state.init.push(
				b.stmt(b.assignment('=', b.member(context.state.node, 'textContent'), value))
			);
		}
	} else if (is_html && name === 'output' && text_only && !metadata.bound_contenteditable) {
		// A form reset can replace the text node, so keep a reference to the element instead.
		const { value } = build_template_chunk(trimmed, context, child_state);
		const set_text = b.id(context.state.scope.generate('set_output'));
		child_state.init.push(b.var(set_text, b.call('$.output_text', context.state.node)));
		child_state.update.push(b.stmt(b.call(set_text, value)));
	} else if (is_customizable_select_element(node) && !custom_renderer) {
		// For <option>, <optgroup>, or <select> elements with rich content, we need to branch based on browser support.
		// Modern browsers preserve rich HTML in options, older browsers strip it to text only.
		// We create a separate template for the rich content and append it to the element.

		const element_node = context.state.node;

		// Add a hydration marker inside the option element so $.child() has an anchor to find
		context.state.template.push_comment();

		// Create a separate template for the rich content
		const fragment_id = b.id(context.state.scope.generate('fragment'));
		const anchor_id = b.id(context.state.scope.generate('anchor'));

		// Create state with a new template for the rich content
		/** @type {typeof state} */
		const select_state = {
			...state,
			init: [],
			update: [],
			after_update: [],
			memoizer: new Memoizer(),
			template: new Template()
		};

		process_children(
			trimmed,
			(is_text) => b.call('$.first_child', fragment_id, is_text && b.true),
			false,
			{
				...context,
				state: select_state
			}
		);

		// Transform the template to $.from_html(...) and hoist it (deduplicating in production)
		const template_name = transform_template(select_state, `${name}_content`, TEMPLATE_FRAGMENT);
		const hydrate_locations = build_hydration_locations_statement(
			select_state,
			template_name,
			fragment_id
		);

		// Build the rich content function body
		// The anchor is the child of the element (a hydration marker during hydration)
		const body = b.block([
			b.var(anchor_id, b.call('$.child', element_node)),
			b.var(fragment_id, b.call(template_name)),
			...select_state.init,
			...(select_state.update.length > 0 ? [build_render_statement(select_state)] : []),
			...select_state.after_update,
			...(hydrate_locations ? [hydrate_locations] : []),
			b.stmt(b.call('$.append', anchor_id, fragment_id))
		]);

		child_state.init.push(b.stmt(b.call('$.customizable_select', element_node, b.arrow([], body))));
	} else {
		/** @type {Expression} */
		let arg = context.state.node;

		// If `hydrate_node` is set inside the element, we need to reset it
		// after the element has been hydrated. We need to check if any child
		// would actually advance the hydrate_node cursor - static elements don't.
		let needs_reset = trimmed.some((node) => node.type !== 'Text' && !is_static_element(node));

		// The same applies if it's a `<template>` element, since we need to
		// set the value of `hydrate_node` to `node.content`
		if (name === 'template' && !custom_renderer) {
			needs_reset = true;
			child_state.init.push(b.stmt(b.call('$.hydrate_template', arg)));
			arg = b.member(arg, 'content');
		}

		process_children(trimmed, (is_text) => b.call('$.child', arg, is_text && b.true), true, {
			...context,
			state: child_state
		});

		if (needs_reset && !fold_reset_into_child(child_state.init, context.state.node)) {
			child_state.init.push(b.stmt(b.call('$.reset', context.state.node)));
		}
	}

	if (needs_block) {
		if (child_state.async_consts && child_state.async_consts.thunks.length > 0) {
			child_state.consts.push(
				b.var(
					child_state.async_consts.id,
					b.call('$.run', b.array(child_state.async_consts.thunks))
				)
			);
		}

		// Wrap children in `{...}` to avoid declaration conflicts
		context.state.init.push(
			b.block([
				...child_state.snippets,
				...child_state.consts,
				...child_state.init,
				...element_state.init,
				child_state.update.length > 0 ? build_render_statement(child_state) : b.empty,
				...child_state.after_update,
				...element_state.after_update
			])
		);
	} else if (node.fragment.metadata.dynamic) {
		context.state.init.push(...child_state.init, ...element_state.init);
		context.state.update.push(...child_state.update);
		context.state.after_update.push(...child_state.after_update, ...element_state.after_update);
	} else {
		context.state.init.push(...element_state.init);
		context.state.after_update.push(...element_state.after_update);
	}

	if (name === 'selectedcontent' && !custom_renderer) {
		context.state.init.push(
			b.stmt(
				b.call(
					'$.selectedcontent',
					context.state.node,
					b.arrow([b.id('$$element')], b.assignment('=', context.state.node, b.id('$$element')))
				)
			)
		);
	}

	if (lookup.has('dir')) {
		// This fixes an issue with Chromium where updates to text content within an element
		// does not update the direction when set to auto. If we just re-assign the dir, this fixes it.
		const dir = b.member(node_id, 'dir');
		context.state.update.push(b.stmt(b.assignment('=', dir, dir)));
	}

	if (!has_spread && needs_special_value_handling) {
		for (const attribute of /** @type {AST.Attribute[]} */ (attributes)) {
			if (attribute.name === 'value') {
				build_element_special_value_attribute(name, node_id, attribute, context, {
					async_multiple
				});
				break;
			}
		}
	}

	// deferred from the attribute loop above, so that the options it selects from
	// have been created and had their values assigned
	if (!custom_renderer && !has_spread && name === 'select') {
		const default_value = /** @type {AST.Attribute[]} */ (attributes).find(
			(attribute) => get_attribute_name(node, attribute) === 'defaultValue'
		);

		if (default_value) {
			const { value, has_state } = build_attribute_value(default_value.value, context, (v, m) =>
				context.state.memoizer.add(v, m)
			);

			const update = b.stmt(b.call('$.set_default_select_value', node_id, value));
			if (has_state) {
				context.state.update.push(update);
			} else {
				init_value(context.state, update, async_multiple, '__defaultValue');
			}
		}

		const value_attribute = lookup.get('value');
		const dynamic_value =
			value_attribute !== undefined &&
			value_attribute.value !== true &&
			!is_text_attribute(value_attribute);

		if (default_value || dynamic_value || bindings.has('value')) {
			context.state.init.push(b.stmt(b.call('$.init_select', node_id)));
		}
	}

	context.state.template.pop_element();
}

/**
 * @param {AST.ClassDirective[]} class_directives
 * @param {ComponentContext} context
 * @param {Memoizer} memoizer
 */
export function build_class_directives_object(
	class_directives,
	context,
	memoizer = context.state.memoizer
) {
	let properties = [];

	for (const d of class_directives) {
		const expression = /** @type Expression */ (context.visit(d.expression));
		properties.push(b.init(d.name, memoizer.add(expression, d.metadata.expression)));
	}

	return b.object(properties);
}

/**
 * @param {AST.StyleDirective[]} style_directives
 * @param {ComponentContext} context
 * @param {Memoizer} memoizer
 */
export function build_style_directives_object(
	style_directives,
	context,
	memoizer = context.state.memoizer
) {
	const normal = b.object([]);
	const important = b.object([]);

	for (const d of style_directives) {
		const expression =
			d.value === true
				? build_getter(b.id(d.name), context.state)
				: build_attribute_value(d.value, context).value;

		const object = d.modifiers.includes('important') ? important : normal;
		object.properties.push(b.init(d.name, memoizer.add(expression, d.metadata.expression)));
	}

	return important.properties.length ? b.array([normal, important]) : normal;
}

/**
 * Builds an attribute or property update, using cached setters so that unrelated
 * updates in the same template effect do not overwrite changes made by the user.
 * @param {AST.RegularElement} element
 * @param {Identifier} node_id
 * @param {string} name
 * @param {Expression} value
 * @param {Array<AST.Attribute | AST.SpreadAttribute>} attributes
 */
function build_element_attribute_update(element, node_id, name, value, attributes) {
	if (name === 'value') {
		return b.call('$.set_value', node_id, value);
	}

	if (name === 'checked') {
		return b.call('$.set_checked', node_id, value);
	}

	if (name === 'selected') {
		return b.call('$.set_selected', node_id, value);
	}

	if (
		// If we would just set the defaultValue property, it would override the value property,
		// because it is set in the template which implicitly means it's also setting the default value,
		// and if one updates the default value while the input is pristine it will also update the
		// current value, which is not what we want, which is why we need to do some extra work.
		name === 'defaultValue' &&
		(attributes.some(
			(attr) => attr.type === 'Attribute' && attr.name === 'value' && is_text_attribute(attr)
		) ||
			(element.name === 'textarea' && element.fragment.nodes.length > 0))
	) {
		return b.call('$.set_default_value', node_id, value);
	}

	if (
		// See defaultValue comment
		name === 'defaultChecked' &&
		attributes.some(
			(attr) => attr.type === 'Attribute' && attr.name === 'checked' && attr.value === true
		)
	) {
		return b.call('$.set_default_checked', node_id, value);
	}

	if (is_dom_property(name) && !custom_renderer) {
		return b.call('$.set_property', node_id, b.literal(name), value);
	}

	return b.call(
		'$.set_attribute',
		node_id,
		b.literal(name),
		value,
		is_ignored(element, 'hydration_attribute_changed') && b.true
	);
}

/**
 * Apply this attribute immediately unless the selection needs to wait for `multiple`.
 * Returns true if the mode is asynchronous.
 * @param {Identifier}	node_id
 * @param {AST.Attribute} attribute
 * @param {ComponentContext} context
 * @param {boolean} is_custom_element
 */
function build_isolated_attribute_update(node_id, attribute, context, is_custom_element) {
	const async_multiple =
		!is_custom_element &&
		get_attribute_chunks(attribute.value).some(
			(chunk) => chunk.type === 'ExpressionTag' && chunk.metadata.expression.is_async()
		);
	const memoizer = async_multiple ? context.state.memoizer : new Memoizer();
	const { value, has_state } = build_attribute_value(attribute.value, context, (value, metadata) =>
		memoizer.add(value, metadata)
	);

	let call;
	if (is_custom_element) {
		// Custom element setters are case-sensitive and may not be idempotent.
		call = b.call('$.set_custom_element_data', node_id, b.literal(attribute.name), value);
	} else {
		// Parse in multiple mode so the browser neither implicitly selects the first
		// option nor discards earlier selections. Set the actual mode before `value`.
		context.state.template.set_prop('multiple', '');
		if (value.type === 'Literal' && value.value === true) return false;
		call = b.call('$.set_multiple', node_id, value);

		if (async_multiple) {
			// Keep the mode and selection in the same effect so they wait for the same blockers.
			context.state.update.push(b.stmt(call));
			return true;
		}
	}

	const update = has_state
		? b.call(
				'$.template_effect',
				b.arrow(memoizer.apply(), call),
				memoizer.sync_values(),
				memoizer.async_values(),
				memoizer.blockers()
			)
		: call;

	context.state.init.push(b.stmt(update));
	return false;
}

/**
 * Serializes an assignment to the value property of a `<select>`, `<option>` or `<input>` element
 * that needs the hidden `__value` property.
 * Returns true if attribute is deemed reactive, false otherwise.
 * @param {string} element
 * @param {Identifier} node_id
 * @param {AST.Attribute} attribute
 * @param {ComponentContext} context
 * @param {{ async_multiple?: boolean }} [options]
 */
function build_element_special_value_attribute(
	element,
	node_id,
	attribute,
	context,
	{ async_multiple } = {}
) {
	const state = context.state;
	const is_select_with_value =
		// attribute.metadata.dynamic would give false negatives because even if the value does not change,
		// the inner options could still change, so we need to always treat it as reactive
		element === 'select' && attribute.value !== true && !is_text_attribute(attribute);

	const { value, has_state } = build_attribute_value(attribute.value, context, (value, metadata) =>
		state.memoizer.add(value, metadata)
	);

	const evaluated = context.state.scope.evaluate(value);

	/** @param {Expression} value */
	const build_update = (value) => {
		const assignment = b.assignment('=', b.member(node_id, '__value'), value);

		const set_value_assignment = b.assignment(
			'=',
			b.member(node_id, 'value'),
			evaluated.is_defined ? assignment : b.logical('??', assignment, b.literal(''))
		);

		return b.stmt(
			is_select_with_value
				? b.sequence([
						set_value_assignment,
						// This ensures a one-way street to the DOM in case it's <select {value}>
						// and not <select bind:value>. We need it in addition to $.init_select
						// because the select value is not reflected as an attribute, so the
						// mutation observer wouldn't notice.
						b.call('$.select_option', node_id, value)
					])
				: set_value_assignment
		);
	};

	if (has_state) {
		const id = b.id(state.scope.generate(`${node_id.name}_value`));

		// `<option>` is a special case: The value property reflects to the DOM. If the value is set to undefined,
		// that means the value should be set to the empty string. To be able to do that when the value is
		// initially undefined, we need to set a value that is guaranteed to be different.
		const init = element === 'option' ? b.object([]) : undefined;

		state.init.push(b.var(id, init));

		// the guard already evaluated `value` into `id`, so read that back rather than
		// evaluating the same expression (and its signal reads) a second time
		state.update.push(
			b.if(b.binary('!==', id, b.assignment('=', id, value)), b.block([build_update(id)]))
		);
	} else {
		init_value(state, build_update(value), async_multiple, '__value');
	}
}

/**
 * @param {ComponentClientTransformState} state
 * @param {Statement} statement
 * @param {boolean | undefined} async_multiple
 * @param {string} property
 */
function init_value(state, statement, async_multiple, property) {
	if (async_multiple) {
		// Wait for `multiple`, but don't reapply static values on subsequent toggles.
		state.update.push(
			b.if(b.unary('!', b.binary('in', b.literal(property), state.node)), b.block([statement]))
		);
	} else {
		state.init.push(statement);
	}
}

/**
 * `<p>{text}</p>` and friends produce `var x = $.child(p, true); $.reset(p);`. That pair is
 * by far the most common shape in compiled output, and `$.only_child` does both, so fold the
 * two together when the `$.child(...)` is the last thing we emitted for this element.
 * @param {Statement[]} init
 * @param {Expression} node_id
 * @returns {boolean} whether the reset was folded in
 */
function fold_reset_into_child(init, node_id) {
	const last = init.at(-1);

	if (
		node_id?.type !== 'Identifier' ||
		last?.type !== 'VariableDeclaration' ||
		last.declarations.length !== 1
	) {
		return false;
	}

	const call = last.declarations[0].init;

	if (
		call?.type !== 'CallExpression' ||
		call.callee.type !== 'Identifier' ||
		call.callee.name !== '$.child' ||
		call.arguments[0]?.type !== 'Identifier' ||
		call.arguments[0].name !== node_id.name
	) {
		return false;
	}

	call.callee = b.id('$.only_child');

	return true;
}
