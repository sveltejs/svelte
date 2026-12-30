/** @import { ArrayExpression, Expression, Literal, ObjectExpression } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { ComponentContext, ComponentServerTransformState } from '../../types.js' */
/** @import { ExpressionMetadata } from '../../../../nodes.js' */
import { is_event_attribute, is_text_attribute } from '../../../../../utils/ast.js';
import { binding_properties } from '../../../../bindings.js';
import { is_custom_element_node } from '../../../../nodes.js';
import * as b from '#compiler/builders';
import {
	ELEMENT_IS_INPUT,
	ELEMENT_IS_NAMESPACED,
	ELEMENT_PRESERVE_ATTRIBUTE_CASE
} from '../../../../../../constants.js';
import { build_attribute_value, build_getter } from './utils.js';
import {
	is_boolean_attribute,
	is_content_editable_binding,
	is_load_error_element
} from '../../../../../../utils.js';
import { escape_html } from '../../../../../../escaping.js';

const WHITESPACE_INSENSITIVE_ATTRIBUTES = ['class', 'style'];

/**
 * @typedef {{ type: 'transformed', name: string, expression: Expression }} TransformedAttribute
 * An attribute whose expression has already been transformed and must not be visited again.
 */

/**
 * Write attributes to the template and return any expression that should replace the children.
 * @param {AST.RegularElement | AST.SvelteElement} node
 * @param {import('zimmerframe').Context<AST.SvelteNode, ComponentServerTransformState>} context
 * @param {(expression: Expression, metadata: ExpressionMetadata) => Expression} transform
 * @param {Expression} [tag]
 */
export function build_element_attributes(node, context, transform, tag) {
	/** @type {Array<AST.Attribute | AST.SpreadAttribute | TransformedAttribute>} */
	const attributes = [];

	/** @type {AST.ClassDirective[]} */
	const class_directives = [];

	/** @type {AST.StyleDirective[]} */
	const style_directives = [];

	/** @type {Expression | null} */
	let content = null;

	const is_html = !node.metadata.svg && !node.metadata.mathml;
	const is_textarea = is_html && node.type === 'RegularElement' && node.name === 'textarea';
	const is_spread_input =
		is_html &&
		node.type === 'RegularElement' &&
		node.name === 'input' &&
		node.metadata.has_spread &&
		!is_custom_element_node(node);

	/** @type {Expression | undefined} */
	let bound_value;
	/** @type {Expression | undefined} */
	let bound_checked;
	/** @type {Expression | undefined} */
	let textarea_default;

	let has_spread = node.type === 'RegularElement' && node.metadata.has_spread;
	let events_to_capture = new Set();

	for (const attribute of node.attributes) {
		if (attribute.type === 'Attribute') {
			const lower = attribute.name.toLowerCase();
			if (is_textarea && !has_spread && attribute.name === 'defaultValue') {
				// Keep unrelated static attributes on the normal serialization path.
				textarea_default = build_attribute_value(attribute.value, context, transform, false, true);
			} else if (is_textarea && !has_spread && lower === 'value') {
				bound_value = build_attribute_value(attribute.value, context, transform, false, true);
			} else if (attribute.name === 'value') {
				if (node.name !== 'select') {
					if (tag && is_html) has_spread = true;
					// omit value attribute for select elements, it's irrelevant for the initially selected value and has no
					// effect on the selected value after the user interacts with the select element (the value _property_ does, but not the attribute)
					attributes.push(attribute);
				}

				// omit event handlers except for special cases
			} else if (is_event_attribute(attribute)) {
				if (
					(attribute.name === 'onload' || attribute.name === 'onerror') &&
					is_load_error_element(node.name)
				) {
					events_to_capture.add(attribute.name);
				}
			} else if (
				is_html &&
				(tag
					? lower === 'defaultvalue' || lower === 'defaultchecked'
					: (attribute.name === 'defaultValue' && (node.name === 'input' || is_textarea)) ||
						(attribute.name === 'defaultChecked' && node.name === 'input'))
			) {
				// Defaults are properties, not attributes. Resolve them with the current
				// value/checked at runtime, when a dynamic tag is also known.
				attributes.push(attribute);
				has_spread = true;
			} else if (attribute.name !== 'defaultValue' && attribute.name !== 'defaultChecked') {
				if (attribute.name === 'class') {
					if (attribute.metadata.needs_clsx) {
						attributes.push({
							...attribute,
							value: {
								.../** @type {AST.ExpressionTag} */ (attribute.value),
								expression: b.call(
									'$.clsx',
									/** @type {AST.ExpressionTag} */ (attribute.value).expression
								)
							}
						});
					} else {
						attributes.push(attribute);
					}
				} else {
					attributes.push(attribute);
				}
			}
		} else if (attribute.type === 'BindDirective') {
			if (attribute.name === 'value' && node.name === 'select') continue;
			if (
				attribute.name === 'value' &&
				attributes.some(
					(attr) =>
						attr.type === 'Attribute' &&
						attr.name === 'type' &&
						is_text_attribute(attr) &&
						attr.value[0].data === 'file'
				)
			) {
				continue;
			}
			if (attribute.name === 'this') continue;

			const binding = binding_properties[attribute.name];
			if (binding?.omit_in_ssr) continue;

			let expression = /** @type {Expression} */ (context.visit(attribute.expression));

			if (expression.type === 'SequenceExpression') {
				expression = b.call(expression.expressions[0]);
			}

			expression = transform(expression, attribute.metadata.expression);

			if (attribute.name === 'innerHTML') {
				// innerHTML is the only binding we don't escape
				content = expression;
			} else if (attribute.name === 'value' && (is_textarea || is_spread_input)) {
				bound_value = expression;
			} else if (attribute.name === 'checked' && is_spread_input) {
				bound_checked = expression;
			} else if (
				is_content_editable_binding(attribute.name) ||
				(attribute.name === 'value' && node.name === 'textarea')
			) {
				content = b.call('$.escape', expression);
			} else if (attribute.name === 'group' && attribute.expression.type !== 'SequenceExpression') {
				const value_attribute = /** @type {AST.Attribute | undefined} */ (
					node.attributes.find((attr) => attr.type === 'Attribute' && attr.name === 'value')
				);
				if (!value_attribute) continue;

				const is_checkbox = node.attributes.some(
					(attr) =>
						attr.type === 'Attribute' &&
						attr.name === 'type' &&
						is_text_attribute(attr) &&
						attr.value[0].data === 'checkbox'
				);

				attributes.push({
					type: 'transformed',
					name: 'checked',
					expression: is_checkbox
						? b.call(
								b.member(b.logical('??', expression, b.array()), 'includes'),
								build_attribute_value(value_attribute.value, context, transform)
							)
						: b.binary(
								'===',
								expression,
								build_attribute_value(value_attribute.value, context, transform)
							)
				});
			} else {
				attributes.push({
					type: 'transformed',
					name: get_attribute_name(node, attribute),
					expression
				});
			}
		} else if (attribute.type === 'SpreadAttribute') {
			attributes.push(attribute);
			has_spread = true;
			if (is_load_error_element(node.name)) {
				events_to_capture.add('onload');
				events_to_capture.add('onerror');
			}
		} else if (attribute.type === 'UseDirective') {
			if (is_load_error_element(node.name)) {
				events_to_capture.add('onload');
				events_to_capture.add('onerror');
			}
		} else if (attribute.type === 'ClassDirective') {
			class_directives.push(attribute);
		} else if (attribute.type === 'StyleDirective') {
			style_directives.push(attribute);
		} else if (attribute.type === 'LetDirective') {
			// do nothing, these are handled inside `build_inline_component`
		} else {
			context.visit(attribute);
		}
	}

	if (has_spread) {
		const [object, ...args] = prepare_element_spread(
			node,
			attributes,
			style_directives,
			class_directives,
			context,
			transform
		);
		const template = context.state.template;
		if (is_textarea || (tag && is_html)) {
			// The attributes and the textarea content need the same merged props.
			const attrs = b.id(context.state.scope.generate('$$attributes'));
			template.push(
				b.const(attrs, object),
				b.call('$.attributes', attrs, ...args, tag ?? b.literal('textarea'))
			);
			if (tag) {
				// $.element knows the actual tag.
				template.push(b.return(attrs));
			} else {
				content = b.call('$.textarea_value', attrs, bound_value);
			}
		} else {
			template.push(b.call('$.attributes', object, ...args, undefined, bound_value, bound_checked));
		}
	} else {
		if (is_textarea) {
			// Static children supply the current value when there's no spread.
			if (node.fragment.nodes.length > 0) textarea_default = undefined;
			if (bound_value || textarea_default) {
				content = b.call('$.textarea_content', bound_value, textarea_default);
			}
		}
		const css_hash = node.metadata.scoped ? context.state.analysis.css.hash : null;

		for (const attribute of /** @type {Array<AST.Attribute | TransformedAttribute>} */ (
			attributes
		)) {
			if (attribute.type === 'transformed') {
				context.state.template.push(
					b.call(
						'$.attr',
						b.literal(attribute.name),
						attribute.expression,
						is_boolean_attribute(attribute.name) && b.true
					)
				);
				continue;
			}

			const name = get_attribute_name(node, attribute);
			const can_use_literal =
				(name !== 'class' || class_directives.length === 0) &&
				(name !== 'style' || style_directives.length === 0);

			if (can_use_literal && (attribute.value === true || is_text_attribute(attribute))) {
				let literal_value = /** @type {Literal} */ (
					build_attribute_value(
						attribute.value,
						context,
						transform,
						WHITESPACE_INSENSITIVE_ATTRIBUTES.includes(name)
					)
				).value;

				if (name === 'class' && css_hash) {
					literal_value = (String(literal_value) + ' ' + css_hash).trim();
				}

				if (name !== 'class' || literal_value) {
					context.state.template.push(
						b.literal(` ${name}="${literal_value === true ? '' : String(literal_value)}"`)
					);
				}

				continue;
			}

			const value = build_attribute_value(
				attribute.value,
				context,
				transform,
				WHITESPACE_INSENSITIVE_ATTRIBUTES.includes(name)
			);

			// pre-escape and inline literal attributes :
			if (can_use_literal && value.type === 'Literal' && typeof value.value === 'string') {
				if (name === 'class' && css_hash) {
					value.value = (value.value + ' ' + css_hash).trim();
				}
				context.state.template.push(b.literal(` ${name}="${escape_html(value.value, true)}"`));
			} else if (name === 'class') {
				context.state.template.push(
					build_attr_class(class_directives, value, context, css_hash, transform)
				);
			} else if (name === 'style') {
				context.state.template.push(
					b.call(
						'$.attr_style',
						value,
						build_style_directives(style_directives, context, transform)
					)
				);
			} else {
				context.state.template.push(
					b.call('$.attr', b.literal(name), value, is_boolean_attribute(name) && b.true)
				);
			}
		}
	}

	if (events_to_capture.size !== 0) {
		for (const event of events_to_capture) {
			context.state.template.push(b.literal(` ${event}="this.__e=event"`));
		}
	}

	return { content, has_spread };
}

/**
 * @param {AST.RegularElement | AST.SvelteElement} element
 * @param {AST.Attribute | AST.BindDirective} attribute
 */
function get_attribute_name(element, attribute) {
	let name = attribute.name;
	if (!element.metadata.svg && !element.metadata.mathml) {
		name = name.toLowerCase();
		// don't lookup boolean aliases here, the server runtime function does only
		// check for the lowercase variants of boolean attributes
	}
	return name;
}

/**
 * @param {AST.RegularElement | AST.SvelteElement} element
 * @param {Array<AST.Attribute | AST.SpreadAttribute | AST.BindDirective | TransformedAttribute>} attributes
 * @param {ComponentContext} context
 * @param {(expression: Expression, metadata: ExpressionMetadata) => Expression} transform
 */
export function build_spread_object(element, attributes, context, transform) {
	const is_form =
		!element.metadata.svg &&
		!element.metadata.mathml &&
		(element.type === 'SvelteElement' || element.name === 'input' || element.name === 'textarea');
	const is_select = element.type === 'RegularElement' && element.name === 'select';
	const object = b.object(
		attributes.map((attribute) => {
			if (attribute.type === 'transformed') {
				return b.prop('init', b.key(attribute.name), attribute.expression);
			} else if (attribute.type === 'Attribute') {
				let name = get_attribute_name(element, attribute);
				if (is_select && name === 'defaultvalue') name = 'defaultValue';
				// Use the same keys as the client so later props overwrite earlier ones.
				if (
					is_form &&
					(element.type === 'SvelteElement' || element.metadata.has_spread) &&
					(name === 'defaultvalue' ||
						name === 'defaultchecked' ||
						name === 'value' ||
						name === 'checked')
				) {
					name = attribute.name;
				}
				const value = build_attribute_value(
					attribute.value,
					context,
					transform,
					WHITESPACE_INSENSITIVE_ATTRIBUTES.includes(name),
					// The runtime escapes both attributes and textarea content.
					is_form
				);

				return b.prop('init', b.key(name), value);
			} else if (attribute.type === 'BindDirective') {
				const name = get_attribute_name(element, attribute);
				const expression = /** @type {Expression} */ (context.visit(attribute.expression));
				const value =
					expression.type === 'SequenceExpression' ? b.call(expression.expressions[0]) : expression;

				return b.prop('init', b.key(name), value);
			}

			return b.spread(
				transform(
					/** @type {Expression} */ (context.visit(attribute)),
					attribute.metadata.expression
				)
			);
		})
	);

	return object;
}

/**
 * Prepare args for $.attributes(...): compute object, css_hash, classes, styles and flags.
 * @param {AST.RegularElement | AST.SvelteElement} element
 * @param {ComponentContext} context
 * @param {(expression: Expression, metadata: ExpressionMetadata) => Expression} transform
 * @returns {[ObjectExpression,Literal | undefined, ObjectExpression | undefined, ObjectExpression | ArrayExpression | undefined, Literal | undefined]}
 */
export function prepare_element_spread_object(element, context, transform) {
	/** @type {Array<AST.Attribute | AST.SpreadAttribute | AST.BindDirective>} */
	const select_attributes = [];
	/** @type {AST.ClassDirective[]} */
	const class_directives = [];
	/** @type {AST.StyleDirective[]} */
	const style_directives = [];

	for (const attribute of element.attributes) {
		if (
			attribute.type === 'Attribute' ||
			attribute.type === 'BindDirective' ||
			attribute.type === 'SpreadAttribute'
		) {
			select_attributes.push(attribute);
		} else if (attribute.type === 'ClassDirective') {
			class_directives.push(attribute);
		} else if (attribute.type === 'StyleDirective') {
			style_directives.push(attribute);
		}
	}

	return prepare_element_spread(
		element,
		select_attributes,
		style_directives,
		class_directives,
		context,
		transform
	);
}

/**
 * Prepare args for $.attributes(...): compute object, css_hash, classes, styles and flags.
 * @param {AST.RegularElement | AST.SvelteElement} element
 * @param {Array<AST.Attribute | AST.SpreadAttribute | AST.BindDirective | TransformedAttribute>} attributes
 * @param {AST.StyleDirective[]} style_directives
 * @param {AST.ClassDirective[]} class_directives
 * @param {ComponentContext} context
 * @param {(expression: Expression, metadata: ExpressionMetadata) => Expression} transform
 * @returns {[ObjectExpression,Literal | undefined, ObjectExpression | undefined, ObjectExpression | ArrayExpression | undefined, Literal | undefined]}
 */
export function prepare_element_spread(
	element,
	attributes,
	style_directives,
	class_directives,
	context,
	transform
) {
	/** @type {ObjectExpression | undefined} */
	let classes;
	let flags = 0;

	if (class_directives.length) {
		const properties = class_directives.map((directive) =>
			b.init(
				directive.name,
				transform(
					/** @type {Expression} */ (context.visit(directive.expression)),
					directive.metadata.expression
				)
			)
		);

		classes = b.object(properties);
	}

	const styles = build_style_directives(style_directives, context, transform);

	if (element.metadata.svg || element.metadata.mathml) {
		flags |= ELEMENT_IS_NAMESPACED | ELEMENT_PRESERVE_ATTRIBUTE_CASE;
	} else if (is_custom_element_node(element)) {
		flags |= ELEMENT_PRESERVE_ATTRIBUTE_CASE;
	} else if (element.type === 'RegularElement' && element.name === 'input') {
		flags |= ELEMENT_IS_INPUT;
	}

	const object = build_spread_object(element, attributes, context, transform);
	const css_hash =
		element.metadata.scoped && context.state.analysis.css.hash
			? b.literal(context.state.analysis.css.hash)
			: undefined;

	return [object, css_hash, classes, styles, flags ? b.literal(flags) : undefined];
}

/**
 *
 * @param {AST.ClassDirective[]} class_directives
 * @param {Expression} expression
 * @param {ComponentContext} context
 * @param {string | null} hash
 * @param {(expression: Expression, metadata: ExpressionMetadata) => Expression} transform
 */
function build_attr_class(class_directives, expression, context, hash, transform) {
	/** @type {ObjectExpression | undefined} */
	let directives;

	if (class_directives.length) {
		directives = b.object(
			class_directives.map((directive) =>
				b.prop(
					'init',
					b.literal(directive.name),
					transform(
						/** @type {Expression} */ (context.visit(directive.expression, context.state)),
						directive.metadata.expression
					)
				)
			)
		);
	}

	let css_hash;

	if (hash) {
		if (expression.type === 'Literal' && typeof expression.value === 'string') {
			// create a new literal, because the printer would use the original node's `raw` text
			expression = b.literal((expression.value + ' ' + hash).trim());
		} else {
			css_hash = b.literal(hash);
		}
	}

	return b.call('$.attr_class', expression, css_hash, directives);
}

/**
 * @param {AST.StyleDirective} directive
 * @param {ComponentContext} context
 * @param {(expression: Expression, metadata: ExpressionMetadata) => Expression} transform
 */
function build_style_directive_value(directive, context, transform) {
	return directive.value === true
		? transform(build_getter(b.id(directive.name), context.state), directive.metadata.expression)
		: build_attribute_value(directive.value, context, transform, true);
}

/**
 * @param {AST.StyleDirective[]} style_directives
 * @param {ComponentContext} context
 * @param {(expression: Expression, metadata: ExpressionMetadata) => Expression} transform
 */
function build_style_directives(style_directives, context, transform) {
	/** @type {ArrayExpression | ObjectExpression | undefined} */
	let directives;

	if (style_directives.length) {
		let normal_properties = [];
		let important_properties = [];

		for (const directive of style_directives) {
			const expression = build_style_directive_value(directive, context, transform);

			let name = directive.name;
			if (name[0] !== '-' || name[1] !== '-') {
				name = name.toLowerCase();
			}

			const property = b.init(name, expression);
			if (directive.modifiers.includes('important')) {
				important_properties.push(property);
			} else {
				normal_properties.push(property);
			}
		}

		if (important_properties.length) {
			directives = b.array([b.object(normal_properties), b.object(important_properties)]);
		} else {
			directives = b.object(normal_properties);
		}
	}

	return directives;
}
