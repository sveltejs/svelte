/** @import { CallExpression, Expression, Pattern } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { ComponentContext } from '../types' */
import { dev, ignore_map, is_ignored } from '../../../../state.js';
import { is_text_attribute } from '../../../../utils/ast.js';
import * as b from '#compiler/builders';
import { binding_properties } from '../../../bindings.js';
import { build_attribute_value } from './shared/element.js';
import { build_bind_this, validate_binding } from './shared/utils.js';

/**
 * A snippet, or the children of a component, can be bound to a different place each time it is
 * rendered, e.g. `bind:group={bag[name]}`. The inputs of these renders share a group, so the
 * runtime needs the place, `[object, key]` or `[source]`, to tell them apart
 * @param {AST.BindDirective} node
 * @param {ComponentContext} context
 */
function build_group_target(node, context) {
	if (
		!context.path.some(
			({ type }) =>
				type === 'SnippetBlock' ||
				type === 'Component' ||
				type === 'SvelteComponent' ||
				type === 'SvelteSelf'
		)
	) {
		return;
	}

	const expression = node.expression;

	if (expression.type === 'MemberExpression') {
		const { object, property, computed } = expression;

		return b.thunk(
			b.array([
				/** @type {Expression} */ (context.visit(object)),
				computed || property.type !== 'Identifier'
					? /** @type {Expression} */ (context.visit(property))
					: b.literal(property.name)
			])
		);
	}

	if (expression.type === 'Identifier') {
		const kind = context.state.scope.get(expression.name)?.kind;

		if (kind === 'state' || kind === 'raw_state' || kind === 'derived') {
			return b.thunk(b.array([expression]));
		}
	}
}

/**
 * @param {AST.BindDirective} node
 * @param {ComponentContext} context
 */
export function BindDirective(node, context) {
	const expression = /** @type {Expression} */ (context.visit(node.expression));
	const property = binding_properties[node.name];

	const parent = /** @type {AST.SvelteNode} */ (context.path.at(-1));

	const has_use =
		node.name !== 'this' &&
		parent.type === 'RegularElement' &&
		parent.attributes.some((a) => a.type === 'UseDirective');
	const is_async = node.metadata.expression.is_async();

	let get, set;

	if (expression.type === 'SequenceExpression') {
		[get, set] = expression.expressions;
	} else {
		if (
			dev &&
			context.state.analysis.runes &&
			expression.type === 'MemberExpression' &&
			(node.name !== 'this' ||
				context.path.some(
					({ type }) =>
						type === 'IfBlock' ||
						type === 'EachBlock' ||
						type === 'AwaitBlock' ||
						type === 'KeyBlock'
				)) &&
			!is_ignored(node, 'binding_property_non_reactive')
		) {
			validate_binding(context.state, node, expression);
		}

		const raw_assignment = b.assignment(
			'=',
			/** @type {Pattern} */ (node.expression),
			b.id('$$value')
		);
		// The assignment is generated, so inherit any ignores attached to the binding
		ignore_map.set(raw_assignment, ignore_map.get(node) ?? []);

		const assignment = /** @type {Expression} */ (context.visit(raw_assignment));

		if (dev) {
			// in dev, create named functions, so that `$inspect(...)` delivers
			// useful stack traces
			get = b.function(b.id('get', node.name_loc), [], b.block([b.return(expression)]));
			set = b.function(
				b.id('set', node.name_loc),
				[b.id('$$value')],
				b.block([b.stmt(assignment)])
			);
		} else {
			// in prod, optimise for brevity
			get = b.thunk(expression);

			/** @type {Expression | undefined} */
			set = b.unthunk(b.arrow([b.id('$$value')], assignment));

			if (get === set) {
				set = undefined;
			}
		}
	}

	/** @type {CallExpression} */
	let call;

	if (property?.event) {
		call = b.call(
			'$.bind_property',
			b.literal(node.name),
			b.literal(property.event),
			context.state.node,
			set ?? get,
			property.bidirectional && get
		);
	} else {
		// special cases
		switch (node.name) {
			// window
			case 'online':
				call = b.call(`$.bind_online`, set ?? get);
				break;

			case 'scrollX':
			case 'scrollY':
				call = b.call(
					'$.bind_window_scroll',
					b.literal(node.name === 'scrollX' ? 'x' : 'y'),
					get,
					set
				);
				break;

			case 'innerWidth':
			case 'innerHeight':
			case 'outerWidth':
			case 'outerHeight':
				call = b.call('$.bind_window_size', b.literal(node.name), set ?? get);
				break;

			// document
			case 'activeElement':
				call = b.call('$.bind_active_element', set ?? get);
				break;

			// media
			case 'muted':
				call = b.call(`$.bind_muted`, context.state.node, get, set);
				break;
			case 'paused':
				call = b.call(`$.bind_paused`, context.state.node, get, set);
				break;
			case 'volume':
				call = b.call(`$.bind_volume`, context.state.node, get, set);
				break;
			case 'playbackRate':
				call = b.call(`$.bind_playback_rate`, context.state.node, get, set);
				break;
			case 'currentTime':
				call = b.call(`$.bind_current_time`, context.state.node, get, set);
				break;
			case 'duration':
				call = b.call(`$.bind_duration`, context.state.node, set ?? get);
				break;
			case 'videoWidth':
			case 'videoHeight':
				call = b.call(`$.bind_video_size`, context.state.node, b.literal(node.name), set ?? get);
				break;
			case 'buffered':
				call = b.call(`$.bind_buffered`, context.state.node, set ?? get);
				break;
			case 'played':
				call = b.call(`$.bind_played`, context.state.node, set ?? get);
				break;
			case 'seekable':
				call = b.call(`$.bind_seekable`, context.state.node, set ?? get);
				break;
			case 'seeking':
				call = b.call(`$.bind_seeking`, context.state.node, set ?? get);
				break;
			case 'ended':
				call = b.call(`$.bind_ended`, context.state.node, set ?? get);
				break;
			case 'readyState':
				call = b.call(`$.bind_ready_state`, context.state.node, set ?? get);
				break;

			case 'scrollTop':
			case 'scrollLeft': {
				// An action or an await can defer the binding until after hydration
				const deferred = has_use || is_async;
				if (deferred && !context.state.hydrating) {
					context.state.hydrating = b.id(context.state.scope.generate('hydrating'));
					context.state.init.push(
						b.var(context.state.hydrating, b.member(context.state.node, 'isConnected'))
					);
				}

				call = b.call(
					'$.bind_element_scroll',
					context.state.node,
					b.literal(node.name),
					get,
					set,
					deferred && context.state.hydrating
				);
				break;
			}

			// dimensions
			case 'contentRect':
			case 'contentBoxSize':
			case 'borderBoxSize':
			case 'devicePixelContentBoxSize':
				call = b.call(
					'$.bind_resize_observer',
					context.state.node,
					b.literal(node.name),
					set ?? get
				);
				break;

			case 'clientWidth':
			case 'clientHeight':
			case 'offsetWidth':
			case 'offsetHeight':
				call = b.call('$.bind_element_size', context.state.node, b.literal(node.name), set ?? get);
				break;

			// various
			case 'value': {
				if (parent?.type === 'RegularElement' && parent.name === 'select') {
					call = b.call(`$.bind_select_value`, context.state.node, get, set);
				} else {
					call = b.call(`$.bind_value`, context.state.node, get, set);
				}
				break;
			}

			case 'files':
				call = b.call(`$.bind_files`, context.state.node, get, set);
				break;

			case 'this':
				call = build_bind_this(node.expression, context.state.node, context);
				break;

			case 'textContent':
			case 'innerHTML':
			case 'innerText':
				call = b.call(
					'$.bind_content_editable',
					b.literal(node.name),
					context.state.node,
					get,
					set
				);
				break;

			// checkbox/radio
			case 'checked':
				call = b.call(`$.bind_checked`, context.state.node, get, set);
				break;

			case 'focused':
				if (parent.type === 'SvelteWindow') {
					call = b.call('$.bind_window_focused', set ?? get);
				} else if (parent.type === 'SvelteDocument') {
					call = b.call('$.bind_document_focused', set ?? get);
				} else if (parent.type === 'SvelteBody') {
					call = b.call('$.bind_body_focused', set ?? get);
				} else {
					call = b.call('$.bind_focused', context.state.node, set ?? get);
				}
				break;

			case 'group': {
				const indexes = node.metadata.parent_each_blocks.map((each) => {
					// if we have a keyed block with an index, the index is wrapped in a source
					return each.metadata.keyed && each.index
						? b.call('$.get', each.metadata.index)
						: each.metadata.index;
				});

				// We need to additionally invoke the value attribute signal to register it as a dependency,
				// so that when the value is updated, the group binding is updated
				let group_getter = get;

				if (parent?.type === 'RegularElement') {
					const value = /** @type {any[]} */ (
						/** @type {AST.Attribute} */ (
							parent.attributes.find(
								(a) =>
									a.type === 'Attribute' &&
									a.name === 'value' &&
									!is_text_attribute(a) &&
									a.value !== true
							)
						)?.value
					);

					if (value !== undefined) {
						group_getter = b.thunk(
							b.block([b.stmt(build_attribute_value(value, context).value), b.return(expression)])
						);
					}
				}

				call = b.call(
					'$.bind_group',
					node.metadata.binding_group_name,
					b.array(indexes),
					context.state.node,
					group_getter,
					set ?? get,
					build_group_target(node, context)
				);
				break;
			}

			default:
				throw new Error('unknown binding ' + node.name);
		}
	}

	let statement = has_use ? b.stmt(b.call('$.effect', b.thunk(call))) : b.stmt(call);

	if (is_async) {
		statement = b.stmt(
			b.call(
				'$.run_after_blockers',
				node.metadata.expression.blockers(),
				b.thunk(b.block([statement]))
			)
		);
	}

	// Bindings need to happen after attribute updates, therefore after the render effect, and in order with events/actions.
	// bind:this is a special case as it's one-way and could influence the render effect.
	if (node.name === 'this') {
		context.state.init.push(statement);
	} else {
		if (has_use) {
			context.state.init.push(statement);
		} else {
			context.state.after_update.push(statement);
		}
	}
}
