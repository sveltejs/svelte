/** @import { BlockStatement, Expression, ExpressionStatement, Literal, Property, Statement } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { ComponentContext } from '../types' */
import { dev, locator } from '../../../../state.js';
import * as b from '#compiler/builders';
import { build_attribute_value } from './shared/element.js';
import { Memoizer } from './shared/utils.js';

/**
 * @param {AST.SlotElement} node
 * @param {ComponentContext} context
 */
export function SlotElement(node, context) {
	// <slot {a}>fallback</slot>  -->   $.slot($$slots.default, { get a() { .. } }, () => ...fallback);
	context.state.template.push_comment();

	/** @type {Property[]} */
	let props = [];

	/**
	 * Objects and spreads in source order, so that the last attribute wins
	 * @type {Expression[]}
	 */
	const props_and_spreads = [];

	/** @type {ExpressionStatement[]} */
	const lets = [];

	const memoizer = new Memoizer();

	let name = b.literal('default');

	for (const attribute of node.attributes) {
		if (attribute.type === 'SpreadAttribute') {
			if (props.length > 0) {
				props_and_spreads.push(b.object(props));
				props = [];
			}

			const { expression: metadata } = attribute.metadata;
			const expression = /** @type {Expression} */ (context.visit(attribute));
			const memoized = memoizer.add(expression, metadata);

			props_and_spreads.push(
				b.thunk(memoized === expression ? expression : b.call('$.get', memoized))
			);
		} else if (attribute.type === 'Attribute') {
			const { value, has_state } = build_attribute_value(
				attribute.value,
				context,
				(value, metadata) =>
					metadata.has_call || metadata.has_await
						? b.call('$.get', memoizer.add(value, metadata))
						: value
			);

			if (attribute.name === 'name') {
				name = /** @type {Literal} */ (value);
			} else if (attribute.name !== 'slot') {
				if (has_state) {
					props.push(b.get(attribute.name, [b.return(value)]));
				} else {
					props.push(b.init(attribute.name, value));
				}
			}
		} else if (attribute.type === 'LetDirective') {
			context.visit(attribute, { ...context.state, let_directives: lets });
		}
	}

	memoizer.apply();

	// Let bindings first, they can be used on attributes
	context.state.init.push(...lets);

	/** @type {Statement[]} */
	const statements = memoizer.deriveds(context.state.analysis.runes);

	const has_spread = props_and_spreads.length > 0;

	if (props.length > 0) {
		props_and_spreads.push(b.object(props));
	}

	const props_expression = has_spread
		? b.call('$.spread_props', ...props_and_spreads)
		: b.object(props);

	const fallback =
		node.fragment.nodes.length === 0
			? b.null
			: b.arrow([b.id('$$anchor')], /** @type {BlockStatement} */ (context.visit(node.fragment)));

	const location = dev && locator(node.start);

	statements.push(
		b.stmt(
			b.call(
				'$.slot',
				context.state.node,
				b.id('$$props'),
				name,
				props_expression,
				fallback,
				location &&
					b.array([
						b.member(b.id(context.state.analysis.name), '$.FILENAME', true),
						b.literal(location.line),
						b.literal(location.column)
					])
			)
		)
	);

	const async_values = memoizer.async_values();
	const blockers = memoizer.blockers();

	if (async_values || blockers) {
		context.state.init.push(
			b.stmt(
				b.call(
					'$.async',
					context.state.node,
					blockers,
					async_values,
					b.arrow([context.state.node, ...memoizer.async_ids()], b.block(statements))
				)
			)
		);
	} else {
		context.state.init.push(statements.length === 1 ? statements[0] : b.block(statements));
	}
}
