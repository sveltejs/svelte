/** @import { AST, Scope } from '#compiler' */
/** @import { Expression } from 'estree' */
/** @import { Context } from '../../../types.js' */
import {
	a11y_distracting_elements,
	a11y_elements,
	a11y_interactive_handlers,
	a11y_interactive_element_to_noninteractive_role_exceptions,
	a11y_labelable,
	a11y_nested_implicit_semantics,
	a11y_non_interactive_element_to_interactive_role_exceptions,
	a11y_recommended_interactive_handlers,
	a11y_required_attributes,
	address_type_tokens,
	autofill_contact_field_name_tokens,
	autofill_field_name_tokens,
	contact_type_tokens,
	input_type_to_implicit_role,
	input_type_to_native_roles,
	invisible_elements,
	menuitem_type_to_implicit_role,
	presentation_roles
} from './constants.js';
import { aria_properties, global_aria_properties, roles } from './data.js';
import {
	regex_heading_tags,
	regex_js_prefix,
	regex_not_whitespace,
	regex_redundant_img_alt,
	regex_starts_with_vowel,
	regex_whitespaces,
	regex_whitespaces_strict
} from '../../../../patterns.js';
import {
	get_attribute_chunks,
	get_attribute_expression,
	is_event_attribute,
	is_expression_attribute,
	is_simple_expression,
	is_text_attribute
} from '../../../../../utils/ast.js';
import { list } from '../../../../../utils/string.js';
import { walk } from 'zimmerframe';
import fuzzymatch from '../../../../../utils/fuzzymatch.js';
import {
	cannot_be_set_statically,
	is_capture_event,
	is_content_editable_binding
} from '../../../../../../utils.js';
import * as w from '../../../../../warnings.js';

/**
 * @param {AST.RegularElement | AST.SvelteElement} node
 * @param {Context} context
 */
export function check_element(node, context) {
	/** @type {Map<string, AST.Attribute>} */
	const attribute_map = new Map();

	/** @type {Set<string>} */
	const handlers = new Set();

	const is_dynamic_element = node.type === 'SvelteElement';

	let has_spread = false;
	let has_contenteditable_attr = false;
	let has_contenteditable_binding = false;

	for (const attribute of node.attributes) {
		switch (attribute.type) {
			case 'Attribute': {
				if (is_event_attribute(attribute)) {
					const event_name = attribute.name.slice(2);
					handlers.add(is_capture_event(event_name) ? event_name.slice(0, -7) : event_name);
				} else {
					attribute_map.set(attribute.name, attribute);
					if (attribute.name === 'contenteditable') {
						has_contenteditable_attr = true;
					}
				}
				break;
			}
			case 'SpreadAttribute': {
				has_spread = true;
				break;
			}
			case 'BindDirective': {
				if (is_content_editable_binding(attribute.name)) {
					has_contenteditable_binding = true;
				}
				break;
			}
			case 'OnDirective': {
				handlers.add(attribute.name);
				break;
			}
		}
	}

	const has_aria_label = attribute_map.has('aria-label') || attribute_map.has('aria-labelledby');
	const is_labelled = has_aria_label || attribute_map.has('title');
	// Statically empty naming values do not label an element for the redundant
	// role checks, while dynamic values may still provide a name at runtime.
	const has_aria_name =
		has_name_value(attribute_map.get('aria-label')) ||
		has_name_value(attribute_map.get('aria-labelledby'));
	const has_accessible_name = has_aria_name || has_name_value(attribute_map.get('title'));

	const element = a11y_elements.get(node.name);
	const kind = element?.kind ?? (element?.role ? roles.get(element.role)?.kind : undefined);

	const is_interactive =
		kind === 'interactive' ||
		((node.name === 'a' || node.name === 'area') && attribute_map.has('href'));

	const is_non_interactive =
		kind === 'non-interactive' ||
		(node.name === 'section' &&
			(attribute_map.has('aria-label') || attribute_map.has('aria-labelledby')));

	const is_static = !is_interactive && !is_non_interactive;

	/** @type {AST.Attribute | undefined} */
	let role;

	for (const attribute of node.attributes) {
		if (attribute.type !== 'Attribute') continue;

		const name = attribute.name.toLowerCase();
		// aria-props
		if (name.startsWith('aria-')) {
			if (invisible_elements.includes(node.name)) {
				// aria-unsupported-elements
				w.a11y_aria_attributes(attribute, { name: node.name });
			}

			const schema = aria_properties.get(name);
			if (schema === undefined) {
				const type = name.slice(5);
				const match = fuzzymatch(
					type,
					[...aria_properties.keys()].map((name) => name.slice('aria-'.length))
				);
				w.a11y_unknown_aria_attribute(
					attribute,
					match === null ? { attribute: type } : { attribute: type, suggestion: match }
				);
			}

			if (name === 'aria-hidden' && regex_heading_tags.test(node.name)) {
				w.a11y_hidden(attribute, { name: node.name });
			}

			// aria-proptypes
			if (schema !== undefined) {
				validate_aria_attribute_value(attribute, name, schema, get_static_value(attribute));
			}

			// aria-activedescendant-has-tabindex
			if (
				name === 'aria-activedescendant' &&
				!is_dynamic_element &&
				!is_interactive &&
				!attribute_map.has('tabindex') &&
				!has_spread
			) {
				w.a11y_aria_activedescendant_has_tabindex(attribute);
			}
		}

		switch (name) {
			// aria-role
			case 'role': {
				role = attribute;
				if (invisible_elements.includes(node.name)) {
					// aria-unsupported-elements
					w.a11y_misplaced_role(attribute, { name: node.name });
				}

				const value = get_static_value(attribute);
				if (typeof value !== 'string') {
					break;
				}
				for (const current_role of get_role_tokens(value)) {
					const role = roles.get(current_role);

					if (role?.kind === 'abstract') {
						w.a11y_no_abstract_role(attribute, { role: current_role });
					} else if (current_role && !role) {
						const match = fuzzymatch(current_role, [...roles.keys()]);
						w.a11y_unknown_role(
							attribute,
							match === null ? { role: current_role } : { role: current_role, suggestion: match }
						);
					}

					// no-redundant-roles
					let implicit_role = get_implicit_role(node.name, attribute_map);

					if (node.name === 'img') {
						// An unnamed `<img>` with an empty `alt` has the implicit role `presentation` or `none`. A spread
						// can override any earlier name or supply one of its own, so the last spread or naming
						// attribute decides: spread last means the role is uncertain, a name last leaves it as
						// `img`, and no name at all with an `alt` present means presentational.
						const last = node.attributes.findLast(
							(attr) =>
								attr.type === 'SpreadAttribute' ||
								(attr.type === 'Attribute' &&
									['alt', 'aria-label', 'aria-labelledby'].includes(attr.name) &&
									has_name_value(attr))
						);

						if (last?.type === 'SpreadAttribute') {
							implicit_role = undefined;
						} else if (!last && attribute_map.has('alt')) {
							implicit_role = 'presentation';
						}
					}

					if (
						(current_role === implicit_role ||
							(implicit_role === 'presentation' && presentation_roles.has(current_role))) &&
						// <ul role="list"> is ok because CSS list-style:none removes the semantics and this is a way to bring them back
						!['ul', 'ol', 'li', 'menu'].includes(node.name) &&
						// <a role="link" /> and <area role="link" /> are ok because without href they don't have a role of link
						!((node.name === 'a' || node.name === 'area') && !attribute_map.has('href')) &&
						// Only unnamed asides scoped to sectioning content have no implicit complementary role
						!(
							node.name === 'aside' &&
							!has_accessible_name &&
							context.path.some(
								(parent) =>
									parent.type === 'SvelteElement' ||
									(parent.type === 'RegularElement' &&
										['article', 'aside', 'nav', 'section'].includes(parent.name))
							)
						)
					) {
						w.a11y_no_redundant_roles(attribute, { role: current_role });
					}

					// Footers and headers are special cases, and should not have redundant roles unless they are the children of sections or articles.
					const is_parent_section_or_article = is_parent(context.path, ['section', 'article']);
					if (!is_parent_section_or_article) {
						const has_nested_redundant_role =
							current_role === a11y_nested_implicit_semantics.get(node.name);
						if (has_nested_redundant_role) {
							w.a11y_no_redundant_roles(attribute, { role: current_role });
						}
					}

					// role-has-required-aria-props
					const required = role?.required_props;
					if (
						required &&
						!is_dynamic_element &&
						!has_spread &&
						!is_semantic_role_element(current_role, node.name, attribute_map) &&
						required.some((prop) => !attribute_map.has(prop))
					) {
						w.a11y_role_has_required_aria_props(attribute, {
							role: current_role,
							props: list(
								required.map((v) => `"${v}"`),
								'and'
							)
						});
					}

					// interactive-supports-focus
					if (
						!has_spread &&
						!has_disabled_attribute(attribute_map) &&
						!is_hidden_from_screen_reader(node.name, attribute_map) &&
						role?.kind === 'interactive' &&
						is_static &&
						!attribute_map.get('tabindex')
					) {
						const has_interactive_handlers = [...handlers].some((handler) =>
							a11y_interactive_handlers.includes(handler)
						);
						if (has_interactive_handlers) {
							w.a11y_interactive_supports_focus(node, { role: current_role });
						}
					}

					// no-interactive-element-to-noninteractive-role
					if (
						!has_spread &&
						is_interactive &&
						role?.kind === 'non-interactive' &&
						!a11y_interactive_element_to_noninteractive_role_exceptions[node.name]?.includes(
							current_role
						)
					) {
						w.a11y_no_interactive_element_to_noninteractive_role(node, {
							element: node.name,
							role: current_role
						});
					}

					// no-noninteractive-element-to-interactive-role
					if (
						!has_spread &&
						is_non_interactive &&
						role?.kind === 'interactive' &&
						!a11y_non_interactive_element_to_interactive_role_exceptions[node.name]?.includes(
							current_role
						)
					) {
						w.a11y_no_noninteractive_element_to_interactive_role(node, {
							element: node.name,
							role: current_role
						});
					}
				}
				break;
			}
			// no-access-key
			case 'accesskey': {
				w.a11y_accesskey(attribute);
				break;
			}
			// no-autofocus
			case 'autofocus': {
				if (node.name !== 'dialog' && !is_parent(context.path, ['dialog'])) {
					w.a11y_autofocus(attribute);
				}
				break;
			}
			// scope
			case 'scope': {
				if (!is_dynamic_element && node.name !== 'th') {
					w.a11y_misplaced_scope(attribute);
				}
				break;
			}
			// tabindex-no-positive
			case 'tabindex': {
				const value = get_static_value(attribute);
				// @ts-ignore todo is tabindex=true correct case?
				if (!isNaN(value) && +value > 0) {
					w.a11y_positive_tabindex(attribute);
				}
				break;
			}
		}
	}

	const role_static_value = /** @type {string} */ (get_effective_role(get_static_text_value(role)));
	const role_kind = roles.get(role_static_value)?.kind;

	// click-events-have-key-events
	if (handlers.has('click')) {
		const is_non_presentation_role =
			role_static_value !== null && !presentation_roles.has(role_static_value);
		if (
			!is_dynamic_element &&
			!is_hidden_from_screen_reader(node.name, attribute_map) &&
			(!role || is_non_presentation_role) &&
			!is_interactive &&
			!has_spread
		) {
			const has_key_event =
				handlers.has('keydown') || handlers.has('keyup') || handlers.has('keypress');
			if (!has_key_event) {
				w.a11y_click_events_have_key_events(node, { element: node.name });
			}
		}
	}

	// Don't infer an implicit role when a spread could supply one.
	const role_value = /** @type {string} */ (
		role || has_spread ? role_static_value : get_implicit_role(node.name, attribute_map)
	);

	// no-noninteractive-tabindex
	if (!is_dynamic_element && !is_interactive && role_kind !== 'interactive') {
		const tab_index = attribute_map.get('tabindex');
		if (
			tab_index &&
			may_have_noninteractive_tabindex(
				get_attribute_value(role),
				get_attribute_value(tab_index),
				context.state.scope,
				can_correlate_attributes(node, role, tab_index)
			)
		) {
			w.a11y_no_noninteractive_tabindex(node);
		}
	}

	// role-supports-aria-props
	const role_definition = roles.get(role_value);
	if (role_definition !== undefined) {
		for (const attr of attribute_map.values()) {
			const name = attr.name.toLowerCase();
			if (
				aria_properties.has(name) &&
				((!(role_definition.global !== false && global_aria_properties.has(name)) &&
					!role_definition.props.includes(name)) ||
					role_definition.prohibited_props?.includes(name))
			) {
				if (role === undefined) {
					w.a11y_role_supports_aria_props_implicit(attr, {
						attribute: attr.name,
						role: role_value,
						name: node.name
					});
				} else {
					w.a11y_role_supports_aria_props(attr, { attribute: attr.name, role: role_value });
				}
			}
		}
	}

	// no-noninteractive-element-interactions
	if (
		!has_spread &&
		!has_contenteditable_attr &&
		!is_hidden_from_screen_reader(node.name, attribute_map) &&
		!presentation_roles.has(role_static_value) &&
		((!is_interactive && role_kind === 'non-interactive') || (is_non_interactive && !role))
	) {
		const has_interactive_handlers = [...handlers].some((handler) =>
			a11y_recommended_interactive_handlers.includes(handler)
		);
		if (has_interactive_handlers) {
			w.a11y_no_noninteractive_element_interactions(node, { element: node.name });
		}
	}

	// no-static-element-interactions
	if (
		!has_spread &&
		(!role || role_static_value !== null) &&
		!is_hidden_from_screen_reader(node.name, attribute_map) &&
		is_static &&
		role_kind === undefined
	) {
		const interactive_handlers = [...handlers].filter((handler) =>
			a11y_interactive_handlers.includes(handler)
		);
		if (interactive_handlers.length > 0) {
			w.a11y_no_static_element_interactions(node, {
				element: node.name,
				handler: list(interactive_handlers)
			});
		}
	}

	// `focus`/`blur` don't bubble, so an element that isn't focusable itself can only be notified
	// about focus changes inside it through `focusin`/`focusout` — accept those as well
	if (
		!has_spread &&
		handlers.has('mouseover') &&
		!handlers.has('focus') &&
		!handlers.has('focusin')
	) {
		w.a11y_mouse_events_have_key_events(node, { event: 'mouseover', accompanied_by: 'focus' });
	}

	if (
		!has_spread &&
		handlers.has('mouseout') &&
		!handlers.has('blur') &&
		!handlers.has('focusout')
	) {
		w.a11y_mouse_events_have_key_events(node, { event: 'mouseout', accompanied_by: 'blur' });
	}

	// element-specific checks
	switch (node.name) {
		case 'a':
		case 'button': {
			const is_hidden =
				is_aria_hidden_true(attribute_map.get('aria-hidden'), context) ||
				has_inert_attribute(attribute_map.get('inert'), context);

			if (!has_spread && !is_hidden && !is_labelled && !has_content(node)) {
				w.a11y_consider_explicit_label(node);
			}
			if (node.name === 'button') {
				break;
			}
			const href = attribute_map.get('href') || attribute_map.get('xlink:href');
			if (href) {
				const href_value = get_static_text_value(href);
				if (href_value !== null) {
					if (href_value === '' || href_value === '#' || regex_js_prefix.test(href_value)) {
						w.a11y_invalid_attribute(href, { href_value, href_attribute: href.name });
					}
				}
			} else if (!has_spread) {
				const id_attribute = attribute_map.get('id');
				const name_attribute = attribute_map.get('name');
				const has_id = id_attribute && get_static_value(id_attribute) !== '';
				const has_name = name_attribute && get_static_value(name_attribute) !== '';
				const aria_disabled_attribute = get_static_value(attribute_map.get('aria-disabled'));
				if (!has_id && !has_name && aria_disabled_attribute !== 'true') {
					warn_missing_attribute(node, ['href']);
				}
			}
			break;
		}
		case 'input': {
			const type = attribute_map.get('type');
			const type_value = get_static_text_value(type);
			if (type_value === 'image' && !has_spread) {
				const required_attributes = ['alt', 'aria-label', 'aria-labelledby'];
				const has_attribute = required_attributes.some((name) => attribute_map.has(name));
				if (!has_attribute) {
					warn_missing_attribute(node, required_attributes, 'input type="image"');
				}
			}
			// autocomplete-valid
			const autocomplete = attribute_map.get('autocomplete');
			if (type && autocomplete) {
				const autocomplete_value = get_static_value(autocomplete);
				if (!is_valid_autocomplete(autocomplete_value)) {
					w.a11y_autocomplete_valid(autocomplete, {
						value: /** @type {string} */ (autocomplete_value),
						type: type_value ?? '...'
					});
				}
			}
			break;
		}
		case 'img': {
			const alt_attribute = attribute_map.get('alt');
			const alt_text = get_static_text_value(alt_attribute);
			const aria_hidden = get_static_value(attribute_map.get('aria-hidden'));
			if (alt_text && aria_hidden !== true && aria_hidden !== 'true' && !has_spread) {
				if (regex_redundant_img_alt.test(alt_text)) {
					w.a11y_img_redundant_alt(/** @type {AST.Attribute} */ (alt_attribute));
				}
			}
			break;
		}
		case 'label': {
			/** @param {AST.TemplateNode} node */
			const has_input_child = (node) => {
				let has = false;
				walk(
					node,
					{},
					{
						_(node, { next }) {
							if (
								node.type === 'SvelteElement' ||
								node.type === 'SlotElement' ||
								node.type === 'Component' ||
								node.type === 'RenderTag' ||
								(node.type === 'RegularElement' &&
									(a11y_labelable.includes(node.name) || node.name === 'slot'))
							) {
								has = true;
							} else {
								next();
							}
						}
					}
				);
				return has;
			};
			if (!has_spread && !attribute_map.has('for') && !has_input_child(node)) {
				w.a11y_label_has_associated_control(node);
			}
			break;
		}
		case 'audio':
		case 'video': {
			if (
				!has_spread &&
				has_media_attribute(node, 'autoplay', context) &&
				!has_media_attribute(node, 'muted', context)
			) {
				w.a11y_autoplay(node, { name: node.name });
			}

			if (node.name !== 'video') {
				break;
			}

			const aria_hidden_attribute = attribute_map.get('aria-hidden');
			const aria_hidden_exist = aria_hidden_attribute && get_static_value(aria_hidden_attribute);

			if (attribute_map.has('muted') || aria_hidden_exist === 'true' || has_spread) {
				return;
			}

			if (!attribute_map.has('src')) {
				// don't warn about missing captions if `<video>` has no `src` —
				// could e.g. be playing a MediaStream
				return;
			}

			const has_caption = node.fragment.nodes.some(
				(child) =>
					child.type === 'RegularElement' &&
					child.name === 'track' &&
					child.attributes.some(
						(a) =>
							a.type === 'SpreadAttribute' ||
							(a.type === 'Attribute' &&
								a.name === 'kind' &&
								String(get_static_value(a)).toLowerCase() === 'captions')
					)
			);
			if (!has_caption) {
				w.a11y_media_has_caption(node);
			}
			break;
		}
		case 'figcaption': {
			if (!is_parent(context.path, ['figure'])) {
				w.a11y_figcaption_parent(node);
			}
			break;
		}
		case 'figure': {
			const children = node.fragment.nodes.filter((node) => {
				if (node.type === 'Comment') return false;
				if (node.type === 'Text') return regex_not_whitespace.test(node.data);
				return true;
			});
			const index = children.findIndex(
				(child) => child.type === 'RegularElement' && child.name === 'figcaption'
			);
			if (index !== -1 && index !== 0 && index !== children.length - 1) {
				w.a11y_figcaption_index(children[index]);
			}
			break;
		}
	}

	if (!has_spread && node.name !== 'a') {
		const required_attributes = a11y_required_attributes[node.name];
		if (required_attributes) {
			const has_attribute = required_attributes.some((name) => attribute_map.has(name));
			if (!has_attribute) {
				warn_missing_attribute(node, required_attributes);
			}
		}
	}

	if (a11y_distracting_elements.includes(node.name)) {
		// no-distracting-elements
		w.a11y_distracting_elements(node, { name: node.name });
	}

	// Check content
	if (
		!has_spread &&
		!is_labelled &&
		!has_contenteditable_binding &&
		regex_heading_tags.test(node.name) &&
		!has_content(node)
	) {
		w.a11y_missing_content(node, { name: node.name });
	}
}

/**
 * @param {AST.Attribute | undefined} attribute
 * @returns {Expression | string | null}
 */
function get_attribute_value(attribute) {
	return attribute && is_expression_attribute(attribute)
		? get_attribute_expression(attribute)
		: get_static_text_value(attribute);
}

/**
 * @param {AST.RegularElement | AST.SvelteElement} node
 * @param {AST.Attribute | undefined} role
 * @param {AST.Attribute} tab_index
 */
function can_correlate_attributes(node, role, tab_index) {
	if (!role) return false;

	const start = Math.min(role.start, tab_index.start);
	const end = Math.max(role.start, tab_index.start);

	// Neither the earlier tabindex nor an intervening attribute may change the test value.
	// Role branches are checked separately when correlating the conditionals below.
	return node.attributes.every((attribute) => {
		if (attribute === role || attribute.start < start || attribute.start >= end) return true;

		return (
			attribute.type === 'Attribute' &&
			get_attribute_chunks(attribute.value).every(
				(chunk) => chunk.type === 'Text' || is_repeatable_expression(chunk.expression)
			)
		);
	});
}

/**
 * @param {Expression} expression
 * @returns {boolean}
 */
function is_repeatable_expression(expression) {
	if (expression.type === 'ConditionalExpression') {
		return (
			is_simple_expression(expression.test) &&
			is_repeatable_expression(expression.consequent) &&
			is_repeatable_expression(expression.alternate)
		);
	}

	return (
		is_simple_expression(expression) ||
		(expression.type === 'UnaryExpression' && expression.argument.type === 'Literal')
	);
}

/**
 * @param {Expression | string | null} role
 * @param {Expression | string | null} tab_index
 * @param {Scope} scope
 * @param {boolean} can_correlate
 * @returns {boolean}
 */
function may_have_noninteractive_tabindex(role, tab_index, scope, can_correlate) {
	if (role !== null && typeof role !== 'string' && role.type === 'ConditionalExpression') {
		if (
			can_correlate &&
			tab_index !== null &&
			typeof tab_index !== 'string' &&
			tab_index.type === 'ConditionalExpression' &&
			role.consequent.type === 'Literal' &&
			typeof role.consequent.value === 'string' &&
			role.alternate.type === 'Literal' &&
			typeof role.alternate.value === 'string' &&
			role.test.type === 'Identifier' &&
			tab_index.test.type === 'Identifier' &&
			role.test.name === tab_index.test.name
		) {
			// Only correlate repeatable tests — identical calls or member reads may differ.
			return (
				may_have_noninteractive_tabindex(
					role.consequent,
					tab_index.consequent,
					scope,
					can_correlate
				) ||
				may_have_noninteractive_tabindex(role.alternate, tab_index.alternate, scope, can_correlate)
			);
		}

		return (
			may_have_noninteractive_tabindex(role.consequent, tab_index, scope, can_correlate) ||
			may_have_noninteractive_tabindex(role.alternate, tab_index, scope, can_correlate)
		);
	}

	if (
		tab_index !== null &&
		typeof tab_index !== 'string' &&
		tab_index.type === 'ConditionalExpression'
	) {
		return (
			may_have_noninteractive_tabindex(role, tab_index.consequent, scope, can_correlate) ||
			may_have_noninteractive_tabindex(role, tab_index.alternate, scope, can_correlate)
		);
	}

	const role_value = typeof role === 'string' ? role : role?.type === 'Literal' ? role.value : null;
	if (
		typeof role_value === 'string' &&
		roles.get(/** @type {string} */ (get_effective_role(role_value)))?.kind === 'interactive'
	) {
		return false;
	}

	if (tab_index === null) return true; // unknown
	if (typeof tab_index === 'string') return Number(tab_index) >= 0;

	const evaluated = scope.evaluate(tab_index);
	if (!evaluated.is_known) return true;
	if (evaluated.value == null) return false; // the attribute is removed

	return Number(evaluated.value) >= 0;
}

/**
 * @param {string} tag_name
 * @param {Map<string, AST.Attribute>} attribute_map
 */
function is_hidden_from_screen_reader(tag_name, attribute_map) {
	if (tag_name === 'input') {
		const type = get_static_value(attribute_map.get('type'));
		if (type === 'hidden') {
			return true;
		}
	}

	const aria_hidden = attribute_map.get('aria-hidden');
	if (!aria_hidden) return false;
	const aria_hidden_value = get_static_value(aria_hidden);
	if (aria_hidden_value === null) return true;
	return aria_hidden_value === true || aria_hidden_value === 'true';
}

/**
 * @param {Map<string, AST.Attribute>} attribute_map
 */
function has_disabled_attribute(attribute_map) {
	const disabled_attr_value = get_static_value(attribute_map.get('disabled'));
	if (disabled_attr_value) {
		return true;
	}

	const aria_disabled_attr = attribute_map.get('aria-disabled');
	if (aria_disabled_attr) {
		const aria_disabled_attr_value = get_static_value(aria_disabled_attr);
		if (aria_disabled_attr_value === 'true') {
			return true;
		}
	}
	return false;
}

/**
 * @param {string} role
 * @param {string} tag_name
 * @param {Map<string, AST.Attribute>} attribute_map
 */
function is_semantic_role_element(role, tag_name, attribute_map) {
	if (tag_name === 'input') {
		const type = /** @type {string} */ (get_static_value(attribute_map.get('type')));
		return input_type_to_native_roles.get(type)?.includes(role) ?? false;
	}

	if (tag_name === 'select') return role === 'combobox';

	return role === a11y_elements.get(tag_name)?.role;
}

/**
 * @param {null | true | string} autocomplete
 */
function is_valid_autocomplete(autocomplete) {
	if (autocomplete === true) {
		return false;
	} else if (!autocomplete) {
		return true; // dynamic value
	}
	const tokens = autocomplete.trim().toLowerCase().split(regex_whitespaces);
	if (typeof tokens[0] === 'string' && tokens[0].startsWith('section-')) {
		tokens.shift();
	}
	if (address_type_tokens.includes(tokens[0])) {
		tokens.shift();
	}
	if (autofill_field_name_tokens.includes(tokens[0])) {
		tokens.shift();
	} else {
		if (contact_type_tokens.includes(tokens[0])) {
			tokens.shift();
		}
		if (autofill_contact_field_name_tokens.includes(tokens[0])) {
			tokens.shift();
		} else {
			return false;
		}
	}
	if (tokens[0] === 'webauthn') {
		tokens.shift();
	}
	return tokens.length === 0;
}

/** @param {Map<string, AST.Attribute>} attribute_map */
function input_implicit_role(attribute_map) {
	const type = get_static_text_value(attribute_map.get('type'));
	if (!type) return;

	const role = input_type_to_implicit_role.get(type);

	// a text field with a `list` is a combobox
	if ((role === 'textbox' || role === 'searchbox') && attribute_map.has('list')) return 'combobox';

	return role;
}

/** @param {Map<string, AST.Attribute>} attribute_map */
function menuitem_implicit_role(attribute_map) {
	const type_attribute = attribute_map.get('type');
	if (!type_attribute) return;
	const type = get_static_text_value(type_attribute);
	if (!type) return;
	return menuitem_type_to_implicit_role.get(type);
}

/**
 * @param {string} name
 * @param {Map<string, AST.Attribute>} attribute_map
 */
function get_implicit_role(name, attribute_map) {
	if (name === 'menuitem') {
		return menuitem_implicit_role(attribute_map);
	} else if (name === 'input') {
		return input_implicit_role(attribute_map);
	} else {
		return a11y_elements.get(name)?.role;
	}
}

/**
 * Role tokens use ASCII whitespace and ASCII case-insensitive matching.
 * @param {string} value
 */
function get_role_tokens(value) {
	return /** @type {string[]} */ (
		// we use this instead of value.toLowerCase() to avoid lowercasing non-ASCII characters
		value.replace(/[A-Z]/g, (char) => char.toLowerCase()).split(regex_whitespaces_strict)
	);
}

/**
 * The `role` attribute can list fallback roles, in which case the element
 * gets the first one that is a known, non-abstract role. Preserve the original
 * value if none match, so invalid roles retain their existing diagnostics.
 * @param {string | null} value
 */
function get_effective_role(value) {
	if (value === null) return null;
	const tokens = get_role_tokens(value);
	// we return the whole value here in case there's no known, non-abstract role in the list
	return tokens.find((role) => roles.has(role) && roles.get(role)?.kind !== 'abstract') ?? value;
}

/**
 * @param {AST.Attribute | undefined} attribute
 */
function get_static_text_value(attribute) {
	const value = get_static_value(attribute);
	if (value === true) return null;
	return value;
}

/**
 * A naming attribute only labels an element when it has a value that is not
 * statically empty. Dynamic values can still provide a name at runtime.
 * @param {AST.Attribute | undefined} attribute
 */
function has_name_value(attribute) {
	if (!attribute) return false;
	const value = get_static_value(attribute);
	return value === null || (value !== true && regex_not_whitespace.test(value));
}

/**
 * @param {AST.Attribute | undefined} attribute
 */
function get_static_value(attribute) {
	if (!attribute) return null;
	if (attribute.value === true) return true;
	if (is_text_attribute(attribute)) return attribute.value[0].data;
	return null;
}

/**
 * @param {AST.Attribute | undefined} attribute
 * @param {Context} context
 */
function is_aria_hidden_true(attribute, context) {
	if (!attribute) return false;
	if (is_expression_attribute(attribute)) {
		const { is_known, value } = context.state.scope.evaluate(get_attribute_expression(attribute));
		return is_known && (value === true || value === 'true');
	}
	return get_static_value(attribute) === 'true';
}

/**
 * @param {AST.Attribute | undefined} attribute
 * @param {Context} context
 */
function has_inert_attribute(attribute, context) {
	if (!attribute) return false;
	if (is_expression_attribute(attribute)) {
		const { is_known, value } = context.state.scope.evaluate(get_attribute_expression(attribute));
		return is_known && Boolean(value);
	}
	return get_static_value(attribute) !== null;
}

/**
 * Treat dynamic values as potentially enabled unless we know otherwise.
 * @param {AST.RegularElement | AST.SvelteElement} node
 * @param {'autoplay' | 'muted'} name
 * @param {Context} context
 */
function has_media_attribute(node, name, context) {
	const server = context.state.options.generate === 'server';

	return node.attributes.some((attribute) => {
		// bind:muted only sets the property on the client.
		if (attribute.type === 'BindDirective') return !server && attribute.name === name;
		if (attribute.type !== 'Attribute' || attribute.name.toLowerCase() !== name) return false;

		// An empty string enables a boolean attribute in HTML, but not a DOM property.
		if (is_expression_attribute(attribute)) {
			const { is_known, value } = context.state.scope.evaluate(get_attribute_expression(attribute));
			if (!is_known) return true;
			return value === '' ? server : !!value;
		}

		// Even a static muted="" is assigned as a property on the client.
		if (!server && cannot_be_set_statically(attribute.name)) {
			return get_static_value(attribute) !== '';
		}

		return true;
	});
}

/**
 * @param {AST.RegularElement | AST.SvelteElement} element
 */
function has_content(element) {
	for (const node of element.fragment.nodes) {
		if (node.type === 'Text') {
			if (node.data.trim() === '') {
				continue;
			}
		}

		if (node.type === 'RegularElement' || node.type === 'SvelteElement') {
			if (node.attributes.some((a) => a.type === 'Attribute' && a.name === 'popover')) {
				continue;
			}

			if (
				node.name === 'img' &&
				node.attributes.some((node) => node.type === 'Attribute' && node.name === 'alt')
			) {
				return true;
			}

			if (node.name === 'selectedcontent') {
				return true;
			}

			if (!has_content(node)) {
				continue;
			}
		}

		// assume everything else has content — this will result in false positives
		// (e.g. an empty `{#if ...}{/if}`) but that's probably fine
		return true;
	}
}

/**
 * @param {AST.SvelteNode[]} path
 * @param {string[]} elements
 */
function is_parent(path, elements) {
	let i = path.length;
	while (i--) {
		const parent = path[i];
		if (parent.type === 'SvelteElement') return true; // unknown, play it safe, so we don't warn
		if (parent.type === 'RegularElement') {
			return elements.includes(parent.name);
		}
	}
	return false;
}

/**
 * @param {AST.Attribute} attribute
 * @param {string} name
 * @param {import('./data.js').AriaProperty} schema
 * @param {string | true | null} value
 */
function validate_aria_attribute_value(attribute, name, schema, value) {
	if (value === null) return;
	if (value === true) value = '';

	switch (schema.type) {
		case 'id':
		case 'string':
			if (value === '') {
				w.a11y_incorrect_aria_attribute_type(attribute, {
					attribute: name,
					type: 'non-empty string'
				});
			}
			break;
		case 'number':
			if (value === '' || isNaN(+value)) {
				w.a11y_incorrect_aria_attribute_type(attribute, { attribute: name, type: 'number' });
			}
			break;
		case 'boolean':
			if (value !== 'true' && value !== 'false') {
				w.a11y_incorrect_aria_attribute_type_boolean(attribute, { attribute: name });
			}
			break;
		case 'idlist':
			if (value === '') {
				w.a11y_incorrect_aria_attribute_type_idlist(attribute, { attribute: name });
			}
			break;
		case 'integer':
			if (value === '' || !Number.isInteger(+value)) {
				w.a11y_incorrect_aria_attribute_type_integer(attribute, { attribute: name });
			}
			break;
		case 'token':
			if (!schema.values.includes(value.toLowerCase())) {
				const values = list(schema.values.map((v) => `"${v}"`));
				w.a11y_incorrect_aria_attribute_type_token(attribute, { attribute: name, values });
			}
			break;
		case 'tokenlist':
			if (
				!value
					.toLowerCase()
					.split(regex_whitespaces)
					.every((v) => schema.values.includes(v))
			) {
				const values = list(schema.values.map((v) => `"${v}"`));
				w.a11y_incorrect_aria_attribute_type_tokenlist(attribute, { attribute: name, values });
			}
			break;
		case 'tristate':
			if (value !== 'true' && value !== 'false' && value !== 'mixed') {
				w.a11y_incorrect_aria_attribute_type_tristate(attribute, { attribute: name });
			}
			break;
	}
}

/**
 * @param {AST.RegularElement |AST.SvelteElement} node
 * @param {string[]} attributes
 * @param {string} name
 */
function warn_missing_attribute(node, attributes, name = node.name) {
	const article =
		regex_starts_with_vowel.test(attributes[0]) || attributes[0] === 'href' ? 'an' : 'a';
	const sequence =
		attributes.length > 1
			? attributes.slice(0, -1).join(', ') + ` or ${attributes[attributes.length - 1]}`
			: attributes[0];

	w.a11y_missing_attribute(node, { name, article, sequence });
}
