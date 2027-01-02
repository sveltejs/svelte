/** @import { Expression, Identifier, SourceLocation } from 'estree' */
/** @import { Location } from 'locate-character' */
/** @import { AST } from '#compiler' */
/** @import { Parser } from '../index.js' */
import { is_reserved, is_void, REGEX_VALID_TAG_NAME } from '../../../../utils.js';
import read_expression, { read_word } from '../read/expression.js';
import { parse_expression_at } from '../acorn.js';
import { read_script } from '../read/script.js';
import read_style from '../read/style.js';
import { decode_character_references } from '../utils/html.js';
import * as e from '../../../errors.js';
import * as w from '../../../warnings.js';
import {
	create_attribute,
	create_fragment,
	ExpressionMetadata,
	is_element_node
} from '../../nodes.js';
import { get_attribute_expression, is_expression_attribute } from '../../../utils/ast.js';
import { closing_tag_omitted } from '../../../../html-tree-validation.js';
import { list } from '../../../utils/string.js';
import { locator, source } from '../../../state.js';
import { is_whitespace } from '../utils/whitespace.js';

const regex_invalid_unquoted_attribute_value = /(\/>|[\s"'=<>`])/y;
const regex_closing_textarea_tag = /<\/textarea(\s[^>]*)?>/iy;
const regex_starts_with_quote_characters = /["']/y;
const regex_attribute_value = /(?:"([^"]*)"|'([^'])*'|([^>\s]+))/y;
const regex_doctype_name = /^![a-zA-Z]+$/;
const regex_namespaced_name = /^[a-zA-Z][a-zA-Z0-9]*:[a-zA-Z][a-zA-Z0-9-]*[a-zA-Z0-9]$/;

/** @param {string} name */
function is_valid_element_name(name) {
	// DOCTYPE (e.g. !DOCTYPE)
	if (regex_doctype_name.test(name)) return true;
	// svelte:* meta tags (e.g. svelte:element, svelte:head)
	if (regex_namespaced_name.test(name)) return true;
	// standard HTML/SVG/MathML elements and custom elements
	return REGEX_VALID_TAG_NAME.test(name);
}
export const regex_valid_component_name =
	// https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Lexical_grammar#identifiers adjusted for our needs
	// (must start with uppercase letter if no dots, can contain dots)
	/^(?:\p{Lu}[$\u200c\u200d\p{ID_Continue}.]*|\p{ID_Start}[$\u200c\u200d\p{ID_Continue}]*(?:\.[$\u200c\u200d\p{ID_Continue}]+)+)$/u;

/** @type {Map<string, AST.ElementLike['type']>} */
const root_only_meta_tags = new Map([
	['svelte:head', 'SvelteHead'],
	['svelte:options', 'SvelteOptions'],
	['svelte:window', 'SvelteWindow'],
	['svelte:document', 'SvelteDocument'],
	['svelte:body', 'SvelteBody']
]);

/** @type {Map<string, AST.ElementLike['type']>} */
const meta_tags = new Map([
	...root_only_meta_tags,
	['svelte:element', 'SvelteElement'],
	['svelte:component', 'SvelteComponent'],
	['svelte:self', 'SvelteSelf'],
	['svelte:fragment', 'SvelteFragment'],
	['svelte:boundary', 'SvelteBoundary']
]);

/** @param {Parser} parser */
export default function element(parser) {
	const start = parser.index++;

	let parent = parser.current();

	if (parser.eat('!--')) {
		const data = parser.read_until('-->');
		parser.eat('-->', true);

		parser.append({
			type: 'Comment',
			start,
			end: parser.index,
			data
		});

		return;
	}

	if (parser.eat('/')) {
		const name = read_tag_name(parser);

		parser.allow_whitespace();
		parser.eat('>', true);

		if (is_void(name)) {
			e.void_element_invalid_content(start);
		}

		if (parser.strict_stack && start >= parser.strict_index) {
			close_strict(parser, parser.strict_stack, start, name);
		}

		// close any elements that don't have their own closing tags, e.g. <div><p></div>
		while (/** @type {AST.RegularElement} */ (parent).name !== name) {
			if (parser.loose && is_element_node(parent)) {
				// Backtrack if an opening tag was read as an attribute.
				const last = parent.attributes.at(-1);
				if (last?.type === 'Attribute' && last.name === `<${name}`) {
					if (!parser.strict_stack && parser.errors?.length === 0) {
						// The stacks diverge here. Copy once, then consume each strict ancestor
						// at most once, regardless of how often loose parsing backtracks.
						parser.strict_stack = [];
						for (const node of parser.stack) push_strict(parser.strict_stack, node);
						close_strict(parser, parser.strict_stack, start, name);
					}
					parser.index = last.start;
					parent.attributes.pop();
					break;
				}
			}

			if (parent.type === 'RegularElement') {
				if (!parser.last_auto_closed_tag || parser.last_auto_closed_tag.tag !== name) {
					const end = parent.fragment.nodes[0]?.start ?? start;
					w.element_implicitly_closed(
						{ start: parent.start, end },
						{ tag: `</${name}>`, closing: `</${parent.name}>` }
					);
				}
			} else {
				if (!parser.strict_stack) invalid_closing_tag(parser, start, name);
				if (parent.type === 'Root') return;
				if (!('name' in parent) && parser.keep_block(parent.start)) return;
			}

			parent.end = start;
			parser.pop();

			parent = parser.current();
		}

		parent.end = parser.index;
		parser.pop();

		if (
			parser.last_auto_closed_tag &&
			(parser.strict_stack ?? parser.stack).length < parser.last_auto_closed_tag.depth
		) {
			parser.last_auto_closed_tag = undefined;
		}

		return;
	}

	const tag = read_tag(parser);

	if (tag.name.startsWith('svelte:') && !meta_tags.has(tag.name)) {
		const bounds = { start: start + 1, end: start + 1 + tag.name.length };
		e.svelte_meta_invalid_tag(bounds, { list: list(Array.from(meta_tags.keys())) });
	}

	if (!is_valid_element_name(tag.name) && !regex_valid_component_name.test(tag.name)) {
		// <div. -> in the middle of typing -> allow in loose mode
		const bounds = { start: start + 1, end: start + 1 + tag.name.length };
		if (!tag.name.endsWith('.')) e.tag_invalid_name(bounds);
		parser.recover(e.tag_invalid_name, bounds);
	}

	if (root_only_meta_tags.has(tag.name)) {
		// A provisional block cannot continue across a root-only tag. Keep
		// scanning for later blocks; the final pass checks the actual placement.
		if (parser.blocks?.pending?.size) {
			while (parser.current() !== parser.root) parser.pop();
			parent = parser.root;
		}
		if (tag.name in parser.meta_tags) {
			e.svelte_meta_duplicate(start, { name: tag.name });
		}

		if (parent.type !== 'Root') {
			e.svelte_meta_invalid_placement(start, { name: tag.name });
		}

		parser.meta_tags[tag.name] = true;
	}

	const type = meta_tags.has(tag.name)
		? meta_tags.get(tag.name)
		: regex_valid_component_name.test(tag.name) || (parser.loose && tag.name.endsWith('.'))
			? 'Component'
			: tag.name === 'title' && parent_is_head(parser.stack)
				? 'TitleElement'
				: // TODO Svelte 6/7: once slots are removed in favor of snippets, always keep slot as a regular element
					tag.name === 'slot' && !parent_is_shadowroot_template(parser.stack)
					? 'SlotElement'
					: 'RegularElement';

	/** @type {AST.ElementLike} */
	const element =
		type === 'RegularElement'
			? {
					type,
					start,
					end: -1,
					name: tag.name,
					name_loc: tag.loc,
					attributes: [],
					fragment: create_fragment(true),
					metadata: {
						svg: false,
						mathml: false,
						scoped: false,
						has_spread: false,
						path: [],
						synthetic_value_node: null
					}
				}
			: /** @type {AST.ElementLike} */ ({
					type,
					start,
					end: -1,
					name: tag.name,
					name_loc: tag.loc,
					attributes: [],
					fragment: create_fragment(true),
					metadata: {
						// unpopulated at first, differs between types
					}
				});

	parser.allow_whitespace();

	let auto_closed;
	// After backtracking the strict parent may differ from the loose one, even
	// if both have the same tag name. Only strict autoclosures affect diagnostics.
	if (parser.strict_stack && start >= parser.strict_index) {
		const name = parser.strict_stack.at(-1)?.regular;
		if (name && closing_tag_omitted(name, tag.name)) {
			parser.strict_stack.pop();
			auto_closed = name;
		}
	}

	if (parent.type === 'RegularElement' && closing_tag_omitted(parent.name, tag.name)) {
		const end = parent.fragment.nodes[0]?.start ?? start;
		w.element_implicitly_closed(
			{ start: parent.start, end },
			{ tag: `<${tag.name}>`, closing: `</${parent.name}>` }
		);
		parent.end = start;
		parser.pop();
		if (!parser.strict_stack) auto_closed = parent.name;
	}

	if (auto_closed) {
		parser.last_auto_closed_tag = {
			tag: auto_closed,
			reason: tag.name,
			depth: (parser.strict_stack ?? parser.stack).length
		};
	}

	/** @type {string[]} */
	const unique_names = [];

	const current = parser.current();
	const script_or_style = tag.name === 'script' || tag.name === 'style';
	const is_top_level_script_or_style = script_or_style && current.type === 'Root';

	if (
		script_or_style &&
		parser.strict_stack?.at(-1)?.node === parser.root &&
		start >= parser.strict_index &&
		parser.errors?.length === 0 &&
		(current !== parser.root || parser.strict_root)
	) {
		check_top_level_tag(parser, start);
	}

	const read = is_top_level_script_or_style ? read_static_attribute : read_attribute;

	let attribute;
	while ((attribute = read(parser))) {
		// animate and transition can only be specified once per element so no need
		// to check here, use can be used multiple times, same for the on directive
		// finally let already has error handling in case of duplicate variable names
		if (
			attribute.type === 'Attribute' ||
			attribute.type === 'BindDirective' ||
			attribute.type === 'StyleDirective' ||
			attribute.type === 'ClassDirective'
		) {
			// `bind:attribute` and `attribute` are just the same but `class:attribute`,
			// `style:attribute` and `attribute` are different and should be allowed together
			// so we concatenate the type while normalizing the type for BindDirective
			const type = attribute.type === 'BindDirective' ? 'Attribute' : attribute.type;
			if (unique_names.includes(type + attribute.name)) {
				e.attribute_duplicate(attribute);
				// <svelte:element bind:this this=..> is allowed
			} else if (attribute.name !== 'this') {
				unique_names.push(type + attribute.name);
			}
		}

		element.attributes.push(attribute);
		parser.allow_whitespace();
	}

	if (element.type === 'Component') {
		element.metadata.expression = new ExpressionMetadata();
	}

	if (element.type === 'SvelteComponent') {
		const index = element.attributes.findIndex(
			/** @param {any} attr */
			(attr) => attr.type === 'Attribute' && attr.name === 'this'
		);
		if (index === -1) {
			e.svelte_component_missing_this(start);
		}

		const definition = /** @type {AST.Attribute} */ (element.attributes.splice(index, 1)[0]);
		if (!is_expression_attribute(definition)) {
			e.svelte_component_invalid_this(definition.start);
		}

		element.expression = get_attribute_expression(definition);
		element.metadata.expression = new ExpressionMetadata();
	}

	if (element.type === 'SvelteElement') {
		const index = element.attributes.findIndex(
			/** @param {any} attr */
			(attr) => attr.type === 'Attribute' && attr.name === 'this'
		);
		if (index === -1) {
			e.svelte_element_missing_this(start);
		}

		const definition = /** @type {AST.Attribute} */ (element.attributes.splice(index, 1)[0]);

		if (definition.value === true) {
			e.svelte_element_missing_this(definition);
		}

		if (!is_expression_attribute(definition)) {
			w.svelte_element_invalid_this(definition);

			// note that this is wrong, in the case of e.g. `this="h{n}"` — it will result in `<h>`.
			// it would be much better to just error here, but we are preserving the existing buggy
			// Svelte 4 behaviour out of an overabundance of caution regarding breaking changes.
			// TODO in 6.0, error
			const chunk = /** @type {Array<AST.ExpressionTag | AST.Text>} */ (definition.value)[0];
			element.tag =
				chunk.type === 'Text'
					? {
							type: 'Literal',
							value: chunk.data,
							raw: `'${chunk.raw}'`,
							start: chunk.start,
							end: chunk.end
						}
					: chunk.expression;
		} else {
			element.tag = get_attribute_expression(definition);
		}

		element.metadata.expression = new ExpressionMetadata();
	}

	if (is_top_level_script_or_style) {
		parser.eat('>', true);

		/** @type {AST.Comment[]} */
		const comments = [];
		let next_start = start;
		for (let i = current.fragment.nodes.length - 1; i >= 0; i--) {
			const node = current.fragment.nodes[i];

			// Don't cross another <script> or <style> even when there's whitespace between them.
			if (node.end !== next_start) break;
			next_start = node.start;

			if (node.type === 'Comment') {
				comments.push(node);
				if (tag.name === 'style') break;
			} else if (node.type !== 'Text' || node.data.trim()) {
				break;
			}
		}

		if (tag.name === 'script') {
			const content = read_script(parser, start, element.attributes);
			if (comments.length > 0) {
				// Attach leading HTML comments to the program so ignores apply to the entire script.
				content.content.leadingComments = comments.reverse().map(({ data, start, end }) => ({
					type: 'Line',
					value: data,
					start,
					end
				}));
			}

			if (content.context === 'module') {
				if (current.module) e.script_duplicate(start);
				current.module = content;
			} else {
				if (current.instance) e.script_duplicate(start);
				current.instance = content;
			}
		} else {
			const content = read_style(parser, start, element.attributes);
			content.content.comment = comments[0] ?? null;

			if (current.css) e.style_duplicate(start);
			current.css = content;
		}
		return;
	}

	parser.append(element);

	const self_closing = parser.eat('/') || is_void(tag.name);
	const closed = parser.eat('>', true, false);

	// Loose parsing mode
	if (!closed) {
		// We may have eaten an opening `<` of the next element and treated it as an attribute...
		const last = element.attributes.at(-1);
		if (last?.type === 'Attribute' && last.name === '<') {
			parser.index = last.start;
			element.attributes.pop();
		} else {
			// ... or we may have eaten part of a following block ...
			const prev_1 = parser.template[parser.index - 1];
			const prev_2 = parser.template[parser.index - 2];
			const current = parser.template[parser.index];
			if (prev_2 === '{' && prev_1 === '/') {
				parser.index -= 2;
			} else if (prev_1 === '{' && (current === '#' || current === '@' || current === ':')) {
				parser.index -= 1;
			} else {
				// ... or we're followed by whitespace, for example near the end of the template,
				// which we want to take in so that language tools has more room to work with
				parser.allow_whitespace();
			}
		}
	}

	if (self_closing || !closed) {
		// don't push self-closing elements onto the stack
		element.end = parser.index;
	} else if (tag.name === 'textarea') {
		// special case
		element.fragment.nodes = read_sequence(
			parser,
			() => {
				regex_closing_textarea_tag.lastIndex = parser.index;
				return regex_closing_textarea_tag.test(parser.template);
			},
			'inside <textarea>'
		);
		parser.read(regex_closing_textarea_tag);
		element.end = parser.index;
	} else if (tag.name === 'script' || tag.name === 'style') {
		// special case
		const start = parser.index;
		const close_tag = `</${tag.name}>`;
		const close_index = parser.template.indexOf(close_tag, parser.index);
		const data = parser.template.slice(
			parser.index,
			close_index === -1 ? parser.template.length : close_index
		);
		parser.index = close_index === -1 ? parser.template.length : close_index;
		const end = parser.index;

		/** @type {AST.Text} */
		const node = {
			start,
			end,
			type: 'Text',
			data,
			raw: data
		};

		element.fragment.nodes.push(node);
		parser.eat(`</${tag.name}>`, true);
		element.end = parser.index;
	} else {
		parser.push(element);
		parser.fragments.push(element.fragment);
	}
}

/**
 * Backtracking can leave a top-level script or style inside a loose element.
 * Check just this tag in its strict context, keeping its comments and duplicate
 * checks separate from the loose AST (which treats its contents as raw text).
 * @param {Parser} parser
 * @param {number} start
 */
function check_top_level_tag(parser, start) {
	const root = (parser.strict_root ??= {
		...parser.root,
		fragment: create_fragment(),
		comments: []
	});
	/** @type {Parser} */
	const strict = Object.create(parser);
	strict.root = root;
	strict.stack = [root];
	strict.strict_stack = undefined;
	strict.loose = false;
	strict.index = start;
	try {
		element(strict);
	} catch (error) {
		parser.report(error);
	}
}

/** @typedef {{ node: AST.TemplateNode, regular: string | null, head: boolean, shadowroot: boolean }} StrictAncestor */

/**
 * A loose ancestor can change whether <title> or <slot> is a regular element.
 * Carry their strict context forward rather than scanning ancestors on every push.
 * @param {StrictAncestor[]} stack
 * @param {AST.TemplateNode} node
 */
export function push_strict(stack, node) {
	const parent = stack.at(-1);
	let head = parent?.head ?? false;
	let shadowroot = parent?.shadowroot ?? false;
	let regular = null;

	if (node.type === 'SvelteHead') head = true;
	if (node.type === 'Component') head = false;
	if (
		node.type === 'RegularElement' ||
		node.type === 'TitleElement' ||
		node.type === 'SlotElement'
	) {
		const special = (node.name === 'title' && head) || (node.name === 'slot' && !shadowroot);
		if (!special) {
			regular = node.name;
			head = false;
			shadowroot ||= has_shadowroot_mode(node);
		}
	}

	stack.push({ node, regular, head, shadowroot });
}

/**
 * @param {Parser} parser
 * @param {StrictAncestor[]} stack
 * @param {number} start
 * @param {string} name
 */
function close_strict(parser, stack, start, name) {
	parser.strict_index = parser.index;
	let current = stack.at(-1);
	while (current?.regular && current.regular !== name) {
		stack.pop();
		current = stack.at(-1);
	}
	const ancestor = current?.node;
	if (ancestor && 'name' in ancestor && ancestor.name === name) {
		stack.pop();
	} else {
		invalid_closing_tag(parser, start, name);
	}
}

/**
 * @param {Parser} parser
 * @param {number} start
 * @param {string} name
 */
function invalid_closing_tag(parser, start, name) {
	if (parser.last_auto_closed_tag && parser.last_auto_closed_tag.tag === name) {
		parser.recover(e.element_invalid_closing_tag_autoclosed, start, {
			name,
			reason: parser.last_auto_closed_tag.reason
		});
	} else {
		parser.recover(e.element_invalid_closing_tag, start, { name });
	}
}

/** @param {AST.TemplateNode[]} stack */
function parent_is_head(stack) {
	let i = stack.length;
	while (i--) {
		const { type } = stack[i];
		if (type === 'SvelteHead') return true;
		if (type === 'RegularElement' || type === 'Component') return false;
	}
	return false;
}

/** @param {AST.BaseElement} node */
function has_shadowroot_mode(node) {
	return node.attributes.some((a) => a.type === 'Attribute' && a.name === 'shadowrootmode');
}

/** @param {AST.TemplateNode[]} stack */
function parent_is_shadowroot_template(stack) {
	// https://developer.chrome.com/docs/css-ui/declarative-shadow-dom#building_a_declarative_shadow_root
	let i = stack.length;
	while (i--) {
		const node = stack[i];
		if (node.type === 'RegularElement' && has_shadowroot_mode(node)) return true;
	}
	return false;
}

/**
 * @param {Parser} parser
 * @returns {AST.Attribute | null}
 */
function read_static_attribute(parser) {
	const start = parser.index;

	const tag = read_tag(parser, true);
	if (!tag.name) return null;

	/** @type {true | Array<AST.Text | AST.ExpressionTag>} */
	let value = true;

	if (parser.eat('=')) {
		parser.allow_whitespace();
		let raw = parser.match_regex(regex_attribute_value);
		if (!raw) {
			e.expected_attribute_value(parser.index);
		}

		parser.index += raw.length;

		const quoted = raw[0] === '"' || raw[0] === "'";
		if (quoted) {
			raw = raw.slice(1, -1);
		}

		value = [
			{
				start: parser.index - raw.length - (quoted ? 1 : 0),
				end: quoted ? parser.index - 1 : parser.index,
				type: 'Text',
				raw: raw,
				data: decode_character_references(raw, true)
			}
		];
	}

	if (parser.match_regex(regex_starts_with_quote_characters)) {
		e.expected_token(parser.index, { token: '=' });
	}

	return create_attribute(tag.name, tag.loc, start, parser.index, value);
}

/**
 * @param {Parser} parser
 * @returns {AST.Attribute | AST.SpreadAttribute | AST.Directive | AST.AttachTag | null}
 */
function read_attribute(parser) {
	/** @type {AST.JSComment | null} */
	// eslint-disable-next-line no-useless-assignment -- it is, in fact, eslint that is useless
	let comment = null;

	while ((comment = read_comment(parser))) {
		parser.root.comments.push(comment);
		parser.allow_whitespace();
	}

	const start = parser.index;

	if (parser.eat('{')) {
		parser.allow_whitespace();

		if (parser.eat('@attach')) {
			parser.require_whitespace();

			const expression = read_expression(parser);
			parser.allow_whitespace();
			parser.eat('}', true);

			/** @type {AST.AttachTag} */
			const attachment = {
				type: 'AttachTag',
				start,
				end: parser.index,
				expression,
				metadata: {
					expression: new ExpressionMetadata()
				}
			};

			return attachment;
		}

		if (parser.eat('...')) {
			const expression = read_expression(parser);

			parser.allow_whitespace();
			parser.eat('}', true);

			/** @type {AST.SpreadAttribute} */
			const spread = {
				type: 'SpreadAttribute',
				start,
				end: parser.index,
				expression,
				metadata: {
					expression: new ExpressionMetadata()
				}
			};

			return spread;
		} else {
			const id = parser.read_identifier();

			if (id.name === '') {
				if (parser.match('#') || parser.match('/') || parser.match('@') || parser.match(':')) {
					// We're likely in an unclosed opening tag and did read part of a block.
					parser.recover(e.attribute_empty_shorthand, start);
					return null;
				}
				if (!parser.match('}')) e.attribute_empty_shorthand(start);
				parser.recover(e.attribute_empty_shorthand, start);
			}

			parser.allow_whitespace();
			parser.eat('}', true);

			/** @type {AST.ExpressionTag} */
			const expression = {
				type: 'ExpressionTag',
				start: id.start,
				end: id.end,
				expression: id,
				metadata: {
					expression: new ExpressionMetadata()
				}
			};

			return create_attribute(id.name, id.loc, start, parser.index, expression);
		}
	}

	const tag = read_tag(parser, true);

	if (!tag.name) return null;

	let end = parser.index;

	parser.allow_whitespace();

	const colon_index = tag.name.indexOf(':');
	const type = colon_index !== -1 && get_directive_type(tag.name.slice(0, colon_index));

	/** @type {true | AST.ExpressionTag | Array<AST.Text | AST.ExpressionTag>} */
	let value = true;
	if (parser.eat('=')) {
		parser.allow_whitespace();

		if (parser.template[parser.index] === '/' && parser.template[parser.index + 1] === '>') {
			const char_start = parser.index;
			parser.index++; // consume '/'
			value = [
				{
					start: char_start,
					end: char_start + 1,
					type: 'Text',
					raw: '/',
					data: '/'
				}
			];
			end = parser.index;
		} else {
			value = read_attribute_value(parser, !type || type === 'StyleDirective');
			end = parser.index;
		}
	} else if (parser.match_regex(regex_starts_with_quote_characters)) {
		e.expected_token(parser.index, { token: '=' });
	}

	if (type) {
		const [directive_name, ...modifiers] = tag.name.slice(colon_index + 1).split('|');

		if (directive_name === '') {
			e.directive_missing_name({ start, end: start + colon_index + 1 }, { type: tag.name });
		}

		// These shorthands are references to variables, not arbitrary expressions.
		// Unlike binding names, references can be named "eval" or "arguments".
		if (
			value === true &&
			(type === 'ClassDirective' || type === 'StyleDirective') &&
			(read_word(directive_name, 0) !== directive_name.length ||
				(is_reserved(directive_name) &&
					directive_name !== 'eval' &&
					directive_name !== 'arguments'))
		) {
			const name_start = start + colon_index + 1;
			parser.recover(e.directive_invalid_shorthand, {
				start: name_start,
				end: name_start + directive_name.length
			});
		}

		if (type === 'StyleDirective') {
			return {
				start,
				end,
				type,
				name: directive_name,
				name_loc: tag.loc,
				modifiers: /** @type {Array<'important'>} */ (modifiers),
				value,
				metadata: {
					expression: new ExpressionMetadata()
				}
			};
		}

		const first_value = value === true ? undefined : Array.isArray(value) ? value[0] : value;

		/** @type {Expression | null} */
		let expression = null;

		if (first_value) {
			const attribute_contains_text =
				/** @type {any[]} */ (value).length > 1 || first_value.type === 'Text';
			if (attribute_contains_text) {
				e.directive_invalid_value(/** @type {number} */ (first_value.start));
			} else {
				// TODO throw a parser error in a future version here if this `[ExpressionTag]` instead of `ExpressionTag`,
				// which means stringified value, which isn't allowed for some directives?
				expression = first_value.expression;
			}
		}

		const directive = /** @type {AST.Directive} */ ({
			start,
			end,
			type,
			name: directive_name,
			name_loc: tag.loc,
			expression,
			metadata: {
				expression: new ExpressionMetadata()
			}
		});

		// @ts-expect-error we do this separately from the declaration to avoid upsetting typescript
		directive.modifiers = modifiers;

		if (directive.type === 'TransitionDirective') {
			const direction = tag.name.slice(0, colon_index);
			directive.intro = direction === 'in' || direction === 'transition';
			directive.outro = direction === 'out' || direction === 'transition';
		}

		// Directive name is expression, e.g. <p class:isRed />
		if (
			(directive.type === 'BindDirective' || directive.type === 'ClassDirective') &&
			!directive.expression
		) {
			directive.expression = /** @type {any} */ ({
				start: start + colon_index + 1,
				end,
				type: 'Identifier',
				name: directive.name
			});
		}

		return directive;
	}

	return create_attribute(tag.name, tag.loc, start, end, value);
}

/**
 * @param {Parser} parser
 * @returns {AST.JSComment | null}
 */
function read_comment(parser) {
	const start = parser.index;

	if (parser.eat('//')) {
		const value = parser.read_until('\n');
		const end = parser.index;

		return {
			type: 'Line',
			start,
			end,
			value,
			loc: {
				start: locator(start),
				end: locator(end)
			}
		};
	}

	if (parser.eat('/*')) {
		const value = parser.read_until('*/');

		parser.eat('*/');
		const end = parser.index;

		return {
			type: 'Block',
			start,
			end,
			value,
			loc: {
				start: locator(start),
				end: locator(end)
			}
		};
	}

	return null;
}

/**
 * @param {string} name
 * @returns {any}
 */
function get_directive_type(name) {
	if (name === 'use') return 'UseDirective';
	if (name === 'animate') return 'AnimateDirective';
	if (name === 'bind') return 'BindDirective';
	if (name === 'class') return 'ClassDirective';
	if (name === 'style') return 'StyleDirective';
	if (name === 'on') return 'OnDirective';
	if (name === 'let') return 'LetDirective';
	if (name === 'in' || name === 'out' || name === 'transition') return 'TransitionDirective';
	return false;
}

/**
 * @param {Parser} parser
 * @param {boolean} allow_text
 * @return {AST.ExpressionTag | Array<AST.ExpressionTag | AST.Text>}
 */
function read_attribute_value(parser, allow_text) {
	const quote_mark = parser.eat("'") ? "'" : parser.eat('"') ? '"' : null;
	const value = read_sequence(
		parser,
		() => {
			// handle common case of quote marks existing outside of regex for performance reasons
			if (quote_mark) return parser.match(quote_mark);
			return !!parser.match_regex(regex_invalid_unquoted_attribute_value);
		},
		'in attribute value',
		allow_text && !!quote_mark,
		(parser, index) => {
			try {
				return parse_expression_at(parser, index);
			} catch (/** @type {any} */ error) {
				// Translate Acorn's error at `/>` before loose expression recovery,
				// e.g. `<Component test={{a:1} />`.
				const pos = error.position?.[0];
				if (
					error.code === 'js_parse_error' &&
					pos !== undefined &&
					parser.template.slice(pos - 1, pos + 1) === '/>'
				) {
					e.expected_token(pos, { token: quote_mark || '}' });
				}
				throw error;
			}
		}
	);

	if (value.length === 0) {
		if (!quote_mark) e.expected_attribute_value(parser.index);
		if (allow_text || parser.match(quote_mark)) {
			value.push({ start: parser.index, end: parser.index, type: 'Text', raw: '', data: '' });
		}
	}

	if (quote_mark) parser.eat(quote_mark);

	if (quote_mark || value.length > 1 || value[0].type === 'Text') {
		return value;
	} else {
		return value[0];
	}
}

/**
 * @param {Parser} parser
 * @param {() => boolean} done
 * @param {string} location
 * @param {boolean} [flush_at_eof]
 * @param {typeof parse_expression_at} [parse]
 * @returns {Array<AST.Text | AST.ExpressionTag>}
 */
function read_sequence(parser, done, location, flush_at_eof = false, parse) {
	/** @type {Array<AST.Text | AST.ExpressionTag>} */
	const chunks = [];
	let chunk_start = parser.index;

	/** @param {number} end */
	function flush(end, template = parser.template) {
		if (end > chunk_start) {
			const raw = template.slice(chunk_start, end);
			chunks.push({
				start: chunk_start,
				end,
				type: 'Text',
				raw,
				data: decode_character_references(raw, true)
			});
		}
	}

	while (parser.index < parser.template.length) {
		const index = parser.index;

		if (done()) {
			flush(parser.index);
			return chunks;
		} else if (parser.eat('{')) {
			if (parser.match('#')) {
				const index = parser.index - 1;
				parser.eat('#');
				// const name = parser.read_until_regex(/[^a-z]/);
				const name = read_lowercase_name(parser);
				e.block_invalid_placement(index, { name, location });
			} else if (parser.match('@')) {
				const index = parser.index - 1;
				parser.eat('@');
				// const name = parser.read_until_regex(/[^a-z]/);
				const name = read_lowercase_name(parser);
				e.tag_invalid_placement(index, { name, location });
			}

			flush(parser.index - 1);

			parser.allow_whitespace();
			const expression = read_expression(parser, undefined, parse);
			parser.allow_whitespace();
			parser.eat('}', true);

			/** @type {AST.ExpressionTag} */
			const chunk = {
				type: 'ExpressionTag',
				start: index,
				end: parser.index,
				expression,
				metadata: {
					expression: new ExpressionMetadata()
				}
			};

			chunks.push(chunk);
			chunk_start = parser.index;
		} else {
			parser.index++;
		}
	}

	parser.recover(e.unexpected_eof, parser.template.length);
	if (flush_at_eof) {
		// Whitespace trimmed from the template is part of the unfinished value.
		parser.index = source.length;
		flush(parser.index, source);
	}
	return chunks;
}

/**
 * @param {Parser} parser
 * @param {boolean} [attribute]
 */
function read_tag_name(parser, attribute = false) {
	const start = parser.index;
	if (start >= parser.template.length) parser.recover(e.unexpected_eof, parser.template.length);

	while (parser.index < parser.template.length) {
		const cc = parser.template.charCodeAt(parser.index);
		if (
			is_whitespace(cc) ||
			cc === 47 || // /
			cc === 62 || // >
			(attribute && (cc === 34 || cc === 39 || cc === 61)) // " ' =
		) {
			break;
		}
		parser.index += 1;
	}

	return parser.template.slice(start, parser.index);
}

/**
 * @param {Parser} parser
 * @param {boolean} [attribute]
 * @returns {Identifier & { start: number, end: number, loc: SourceLocation }}
 */
function read_tag(parser, attribute = false) {
	const start = parser.index;
	const name = read_tag_name(parser, attribute);
	const end = parser.index;

	return {
		type: 'Identifier',
		name,
		start,
		end,
		loc: {
			start: locator(start),
			end: locator(end)
		}
	};
}

/** @param {Parser} parser */
function read_lowercase_name(parser) {
	const start = parser.index;
	while (parser.index < parser.template.length) {
		const cc = parser.template.charCodeAt(parser.index);
		// a-z
		if (cc < 97 || cc > 122) break;
		parser.index += 1;
	}
	return parser.template.slice(start, parser.index);
}
