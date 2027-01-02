/** @import * as ESTree from 'estree'; */
/** @import { AST } from '#compiler'; */
/** @import { Context, Visitors } from 'esrap' */
import * as esrap from 'esrap';
import ts from 'esrap/languages/ts';
import { walk } from 'zimmerframe';
import { is_void } from '../../utils.js';
import { parse } from '../phases/1-parse/acorn.js';
import { regex_ends_with_whitespaces, regex_starts_with_whitespaces } from '../phases/patterns.js';

/** Threshold for when content should be formatted on separate lines */
const LINE_BREAK_THRESHOLD = 50;

/** Characters that are valid in a CSS identifier without escaping */
const REGEX_IDENTIFIER_CHAR = /^[a-zA-Z0-9_-]$/;

/** Hex digits — a backslash followed by one of these is read as a hex escape */
const REGEX_HEX_DIGIT = /[0-9a-fA-F]/;

/**
 * Quote a CSS attribute selector value. The parser keeps escape sequences as
 * written, so a quote mark that also appears unescaped in the value would end
 * it early — pick the other one, or escape the `"` when both are present.
 * @param {string} value
 */
function quote_attribute_value(value) {
	const unescaped = value.replace(/\\./gs, '');
	const double = unescaped.includes('"');
	const single = unescaped.includes("'");

	if (double && !single) return `'${value}'`;
	if (!double) return `"${value}"`;

	let escaped = '';
	for (let i = 0; i < value.length; i += 1) {
		if (value[i] === '\\') {
			escaped += value[i] + value.charAt(++i);
		} else {
			escaped += value[i] === '"' ? '\\"' : value[i];
		}
	}
	return `"${escaped}"`;
}

/**
 * Re-escape a CSS identifier name so that it prints as valid CSS.
 *
 * `parse` decodes CSS escape sequences when building the AST — `\31` becomes `1`,
 * `\a` becomes a newline — but keeps single-character escapes such as `\.` and
 * escaped backslashes intact. When printing we therefore only need to escape the
 * characters that would be illegal in a bare identifier: a leading digit, `-`
 * followed by a digit, whitespace and control characters, and anything else that
 * is not already escaped.
 * @param {string} name
 */
function escape_identifier(name) {
	let escaped = '';
	let i = 0;

	while (i < name.length) {
		const char = name[i];

		if (char === '\\') {
			const next = name.charAt(i + 1);
			if (next === '' || REGEX_HEX_DIGIT.test(next)) {
				// A literal backslash in a name must itself be escaped: `\5c `
				// re-parses to a backslash, whereas a backslash followed by a hex
				// digit (or by nothing) would be read back as a hex escape.
				escaped += '\\5c ';
				i += 1;
				continue;
			}

			// Already escaped — copy the backslash and the escaped character as-is.
			escaped += '\\' + next;
			i += 2;
			continue;
		}

		const code = /** @type {number} */ (char.codePointAt(0));
		const is_leading_digit = i === 0 && char >= '0' && char <= '9';
		const is_leading_hyphen_digit =
			i === 0 && char === '-' && name.charAt(i + 1) >= '0' && name.charAt(i + 1) <= '9';

		if (
			is_leading_digit ||
			is_leading_hyphen_digit ||
			!(REGEX_IDENTIFIER_CHAR.test(char) || code >= 160)
		) {
			escaped += `\\${code.toString(16)} `;
		} else {
			escaped += char;
		}

		i += 1;
	}

	return escaped;
}

/**
 * Snippet type parameters are printed verbatim. Exclude their comments before
 * esrap visits any nodes, since even a script after a snippet is printed first.
 * @param {AST.Root} ast
 */
function get_comments(ast) {
	const comments = ast.comments ?? [];
	if (comments.length === 0) return comments;

	/** @type {Set<AST.JSComment>} */
	const verbatim = new Set();
	walk(/** @type {AST.SvelteNode} */ (ast.fragment), null, {
		SnippetBlock(node, { visit }) {
			visit(node.body);

			const start = node.expression.end;
			if (start == null || !node.typeParams || !/\/[/*]/.test(node.typeParams)) return;

			const limit = node.parameters[0]?.start ?? node.end;
			let i = comments.findIndex((comment) => comment.start > start);
			if (i === -1 || comments[i].end >= limit) return;

			// Use the TypeScript parser to distinguish comments from literals. A JS
			// tokenizer alone can mistake division after a non-null assertion for a regexp.
			const signature = `<${node.typeParams}>`;
			/** @type {AST.JSComment[]} */
			const local = [];
			parse(`${signature}() => {}`, local, true);
			if (local.length === 0) return;

			// Whitespace can separate the name and `<`, so align the first comment
			// in the signature with the first one after the name.
			const offset = comments[i].start - local[0].start;
			if (offset + signature.length >= limit) return;

			for (const { type, value, start, end } of local) {
				const comment = comments[i++];
				if (!comment || comment.start !== offset + start || comment.end !== offset + end) break;
				// The parser de-indents multiline block comments.
				if (comment.value === value || (type === 'Block' && value.includes('\n'))) {
					verbatim.add(comment);
				}
			}
		}
	});

	return comments.filter((comment) => !verbatim.has(comment));
}

/**
 * `print` converts a Svelte AST node back into Svelte source code.
 * It is primarily intended for tools that parse and transform components using the compiler’s modern AST representation.
 *
 * `print(ast)` requires an AST node produced by parse with modern: true, or any sub-node within that modern AST.
 * The result contains the generated source and a corresponding source map.
 * The output is valid Svelte, but formatting details such as whitespace or quoting may differ from the original.
 * @param {AST.SvelteNode} ast
 * @param {import('./types.js').Options | undefined} options
 */
export function print(ast, options = undefined) {
	const comments = ast.type === 'Root' ? get_comments(ast) : [];
	const state = {
		preserve_whitespace: ast.type === 'Root' && ast.options?.preserveWhitespace ? 1 : 0
	};
	const css_comments =
		(ast.type === 'Root' ? ast.css?.comments : ast.type === 'StyleSheet' ? ast.comments : null) ||
		[];

	const javascript = javascript_visitors(ast, comments, options);

	return esrap.print(
		ast,
		/** @type {Visitors<AST.SvelteNode>} */ ({
			...javascript.visitors,
			...svelte_visitors(javascript.comments, state, javascript.snippet_comments),
			...css_visitors(css_comments, javascript.comments)
		}),
		{
			indent: options?.indent
		}
	);
}

/**
 * @param {AST.SvelteNode} ast
 * @param {AST.JSComment[]} comments
 * @param {import('./types.js').Options | undefined} options
 * @returns {{ visitors: Visitors<AST.SvelteNode>, comments: AST.JSComment[], snippet_comments: Map<AST.SnippetBlock, AST.JSComment[]> }}
 */
function javascript_visitors(ast, comments, options) {
	// esrap still owns interior JS comments; trailing comments at Svelte boundaries
	// are printed separately so they cannot leak into the next tag.
	/** @type {AST.JSComment[]} */
	const js_comments = [];
	const js_visitors = ts({
		comments: js_comments,
		getLeadingComments: options?.getLeadingComments,
		getTrailingComments: options?.getTrailingComments
	});
	/** @type {Map<ESTree.Node, ESTree.Comment[]>} */
	const boundary_comments = new Map();
	/** @type {Set<number>} */
	const owned_comments = new Set();
	const parenthesized = new Set();
	/** @type {Map<AST.SnippetBlock, AST.JSComment[]>} */
	const snippet_comments = new Map();

	/**
	 * @param {ESTree.Node} node
	 * @param {ESTree.Comment[] | undefined} trailing
	 */
	function own_comments(node, trailing) {
		// a comment is printed only once
		const fresh = trailing?.filter(
			(comment) => !owned_comments.has(/** @type {AST.JSComment} */ (comment).start)
		);
		if (!fresh?.length) return;
		boundary_comments.set(node, [...(boundary_comments.get(node) ?? []), ...fresh]);
		for (const comment of fresh) owned_comments.add(/** @type {AST.JSComment} */ (comment).start);
	}

	/**
	 * @param {ESTree.Node} node
	 * @param {number} end
	 */
	function own_comments_in_range(node, end) {
		own_comments(
			node,
			comments.filter(
				(comment) =>
					comment.start >= /** @type {AST.BaseNode} */ (node).end &&
					comment.end <= end &&
					!owned_comments.has(comment.start)
			)
		);
	}

	/**
	 * esrap prints a comment before the next node it visits, so a comment after the start
	 * of the last node in a tag could end up in the next tag. Print those after `node` if
	 * they are outside of it, or else after the outermost node that ends before them.
	 * @param {ESTree.Node} node
	 * @param {number} [tag_end] the end of the tag, if `node` ends it
	 */
	function own_boundary_comments(node, tag_end) {
		let last_start = /** @type {AST.BaseNode} */ (node).start;
		// a type annotation can end after its node
		let end = /** @type {AST.BaseNode} */ (node).end;
		/** @type {Array<[ESTree.Node, ESTree.Node[], AST.JSComment]>} */
		const trailing = [];
		/** @type {Array<ESTree.CallExpression | ESTree.NewExpression>} */
		const calls = [];

		walk(node, null, {
			_(child, { next, path }) {
				// the walker also visits the comments attached to nodes
				const type = /** @type {string} */ (child.type);
				if (type === 'Line' || type === 'Block') return;
				// esrap writes template strings as they are, so no comment is printed before them
				if (child.type !== 'TemplateElement') {
					last_start = Math.max(last_start, /** @type {AST.BaseNode} */ (child).start);
				}
				end = Math.max(end, /** @type {AST.BaseNode} */ (child).end);
				for (const comment of child.trailingComments ?? []) {
					trailing.push([child, [...path], /** @type {AST.JSComment} */ (comment)]);
				}
				if (
					(child.type === 'CallExpression' || child.type === 'NewExpression') &&
					child.arguments.length === 0
				) {
					if (!path.some((node) => LISTS.has(node.type))) calls.push(child);
				}
				next();
			}
		});

		/**
		 * Acorn attaches only the first of a line and a block comment, so take the rest too
		 * @param {ESTree.Node} anchor
		 * @param {number} start
		 * @param {number | undefined} bound
		 */
		function own_following(anchor, start, bound) {
			if (bound !== undefined) own_comments(anchor, comments_between(comments, start, bound));
		}

		for (const [child, path, comment] of trailing) {
			if (comment.start >= end) {
				own_comments(node, [comment]);
				continue;
			}

			if (comment.start <= last_start) continue;

			let anchor = child;
			let i = path.length - 1;
			while (i >= 0 && /** @type {AST.BaseNode} */ (path[i]).end <= comment.start) {
				anchor = path[i--];
			}
			if (LISTS.has(path[i]?.type)) continue;

			own_comments(anchor, [comment]);
			own_following(anchor, comment.end, /** @type {AST.BaseNode | undefined} */ (path[i])?.end);
		}

		// Acorn does not attach a comment inside `foo( /* c */)` to any node
		for (const call of calls) {
			own_comments(
				call,
				comments_between(
					comments,
					/** @type {AST.BaseNode} */ (call.callee).end,
					/** @type {AST.BaseNode} */ (call).end
				).filter((comment) => comment.start > last_start)
			);
		}

		own_following(node, end, tag_end);
	}

	walk(/** @type {AST.SvelteNode | ESTree.Node} */ (ast), null, {
		Root(node, { next, visit }) {
			// Options have no `type`, so the walker does not traverse them automatically.
			for (const attribute of node.options?.attributes ?? []) visit(attribute);
			next();
		},
		SnippetBlock(node, { next }) {
			next();
			const parameter = node.parameters.at(-1);
			if (parameter) {
				// Pattern parsing may leave comments after the last parameter unattached.
				// Keep them in the header, rather than flushing them inside the body.
				own_comments_in_range(parameter, node.body.nodes[0]?.start ?? node.end);
			} else {
				// Without parameters, the snippet visitor prints them between the parentheses
				const inner = comments_between(
					comments,
					/** @type {AST.BaseNode} */ (node.expression).end,
					node.body.nodes[0]?.start ?? node.end
				);
				for (const comment of inner) owned_comments.add(comment.start);
				if (inner.length > 0) snippet_comments.set(node, inner);
			}
		},
		DebugTag(node, { next }) {
			next();
			const identifier = node.identifiers.at(-1);
			// Comments after the last identifier are not attached to it
			if (identifier) own_comments_in_range(identifier, node.end);
		},
		_(node, { next, path }) {
			if (node.type in js_visitors) {
				const js = /** @type {ESTree.Node} */ (node);
				if (js.type === 'VariableDeclaration') {
					// The tag visitors print declarators without visiting their declaration.
					for (const declaration of js.declarations) {
						if (declaration.init) {
							own_boundary_comments(
								declaration.init,
								path.at(-1)?.type === 'ConstTag'
									? /** @type {AST.ConstTag} */ (path.at(-1)).end
									: undefined
							);
							if (path.at(-1)?.type === 'DeclarationTag') {
								// Statement parsing does not preserve parentheses, and may only
								// attach the first comment after an initializer. Collect the rest
								// from its declarator's span, without taking comments between declarators.
								own_comments_in_range(
									declaration.init,
									/** @type {AST.BaseNode} */ (declaration).end
								);
								// Declaration tags only accept initializer comments inside parentheses.
								if (boundary_comments.has(declaration.init)) parenthesized.add(declaration.init);
							}
						}
					}
				} else if (js.type === 'SequenceExpression' && path.at(-1)?.type === 'BindDirective') {
					// Function bindings likewise omit the SequenceExpression wrapper.
					// Comments after the getter stay with the setter, as esrap prints them before it.
					const set = js.expressions[1];
					own_comments(set, js.trailingComments);
					own_boundary_comments(set, /** @type {AST.BindDirective} */ (path.at(-1)).end);
				} else if (js.type !== 'Program') {
					const parent = path.at(-1);
					const list =
						parent?.type === 'SnippetBlock'
							? parent.parameters
							: parent?.type === 'DebugTag'
								? parent.identifiers
								: null;
					// Likewise, comments after an item of a list stay with the next item.
					if (list && js !== list.at(-1)) return;
					own_boundary_comments(
						js,
						parent && TAGS.has(parent.type) ? /** @type {AST.BaseNode} */ (parent).end : undefined
					);
				}
				return;
			}
			next();
		}
	});

	for (const trailing of boundary_comments.values()) {
		trailing.sort(
			(a, b) => /** @type {AST.JSComment} */ (a).start - /** @type {AST.JSComment} */ (b).start
		);
	}

	for (const comment of comments) {
		if (!owned_comments.has(comment.start)) js_comments.push(comment);
	}
	const visit_js = /** @type {NonNullable<Visitors<AST.SvelteNode>['_']>} */ (js_visitors._);

	return {
		comments: js_comments,
		snippet_comments,
		visitors: {
			...js_visitors,
			_(node, context, visit) {
				if (parenthesized.has(node)) context.write('(');
				visit_js(node, context, visit);
				// JavaScript cannot carry these comments across a Svelte syntax boundary.
				write_comments(context, boundary_comments.get(/** @type {ESTree.Node} */ (node)));
				if (parenthesized.has(node)) context.write(')');
			}
		}
	};
}

/** esrap prints the comments before the closing bracket of these itself */
const LISTS = new Set(['ArrayExpression', 'BlockStatement', 'ObjectExpression']);

/** Tags that end right after their expression */
const TAGS = new Set([
	'AnimateDirective',
	'AttachTag',
	'BindDirective',
	'ClassDirective',
	'ExpressionTag',
	'HtmlTag',
	'LetDirective',
	'OnDirective',
	'RenderTag',
	'SpreadAttribute',
	'TransitionDirective',
	'UseDirective'
]);

/**
 * The comments that start between `start` and `end`
 * @param {AST.JSComment[]} comments
 * @param {number} start
 * @param {number} end
 */
function comments_between(comments, start, end) {
	let low = 0;
	let high = comments.length;

	while (low < high) {
		const middle = (low + high) >> 1;
		if (comments[middle].start < start) low = middle + 1;
		else high = middle;
	}

	let i = low;
	while (i < comments.length && comments[i].start < end) i += 1;

	return comments.slice(low, i);
}

/**
 * @param {Context} context
 * @param {ESTree.Comment[] | undefined} comments
 */
function write_comments(context, comments = []) {
	for (let i = 0; i < comments.length; i += 1) {
		const comment = comments[i];

		// a line comment already ends with a newline
		if (comments[i - 1]?.type !== 'Line') context.write(' ');

		if (comment.type === 'Line') {
			context.write('//' + comment.value);
			context.newline();
		} else {
			const lines = comment.value.split('\n');
			context.write('/*');
			for (let j = 0; j < lines.length; j++) {
				if (j > 0) context.newline();
				context.write(lines[j]);
			}
			context.write('*/');
		}
	}
}

/**
 * @param {Context} context
 * @param {AST.SvelteNode} node
 * @param {boolean} preserve_whitespace
 * @param {boolean} allow_inline
 */
function block(context, node, preserve_whitespace = false, allow_inline = false) {
	if (preserve_whitespace) {
		context.visit(node);
		return;
	}

	const child_context = context.new();
	child_context.visit(node);

	if (child_context.empty()) {
		return;
	}

	// Wrapping at fragment edges is safe even when adjacent children must stay together.
	if (allow_inline && !child_context.multiline && child_context.measure() <= LINE_BREAK_THRESHOLD) {
		context.append(child_context);
	} else {
		context.indent();
		context.newline();
		context.append(child_context);
		context.dedent();
		context.newline();
	}
}

/**
 * @param {AST.BaseNode} node
 * @param {AST.BaseElement['attributes']} attributes
 * @param {Context} context
 * @param {AST.JSComment[]} comments
 * @returns {boolean} true if attributes were formatted on multiple lines
 */
function attributes(node, attributes, context, comments) {
	if (attributes.length === 0) {
		return false;
	}

	let length = -1;

	let comment_index = comments.findIndex((comment) => comment.start > node.start);

	if (comment_index === -1) {
		comment_index = comments.length;
	}

	const separator = context.new();
	let previous_attribute_end = node.start;

	const children = attributes.map((attribute) => {
		const child_context = context.new();

		while (comment_index < comments.length) {
			const comment = comments[comment_index];

			if (comment.start < attribute.start) {
				// Inside a previous attribute's value can be comments which don't
				// advance comment_index, therefore this additional check
				if (comment.start >= previous_attribute_end) {
					if (comment.type === 'Line') {
						child_context.write('//' + comment.value);
						child_context.newline();
					} else {
						child_context.write('/*' + comment.value + '*/'); // TODO match indentation?
						child_context.append(separator);
					}
				}

				comment_index += 1;
			} else {
				break;
			}
		}

		child_context.visit(attribute);
		previous_attribute_end = attribute.end;

		length += child_context.measure() + 1;

		return child_context;
	});

	let multiline = context.multiline || length > LINE_BREAK_THRESHOLD;

	if (multiline) {
		separator.newline();
		context.indent();
		for (const child of children) {
			context.newline();
			context.append(child);
		}
		context.dedent();
		context.newline();
	} else {
		separator.write(' ');
		for (const child of children) {
			context.write(' ');
			context.append(child);
		}
	}

	return multiline;
}

/**
 * @param {AST.BaseElement} node
 * @param {Context} context
 * @param {AST.JSComment[]} comments
 * @param {{ preserve_whitespace: number }} state
 */
function base_element(node, context, comments, state) {
	const child_context = context.new();

	child_context.write('<' + node.name);

	// Handle special Svelte components/elements that need 'this' attribute
	if (node.type === 'SvelteComponent') {
		child_context.write(' this={');
		child_context.visit(/** @type {AST.SvelteComponent} */ (node).expression);
		child_context.write('}');
	} else if (node.type === 'SvelteElement') {
		child_context.write(' this={');
		child_context.visit(/** @type {AST.SvelteElement} */ (node).tag);
		child_context.write('}');
	}

	const multiline_attributes = attributes(node, node.attributes, child_context, comments);
	const is_doctype_node = node.name.toLowerCase() === '!doctype';
	const is_self_closing =
		is_void(node.name) || (node.type === 'Component' && node.fragment.nodes.length === 0);

	if (is_doctype_node) child_context.write(`>`);
	else if (is_self_closing) {
		child_context.write(`${multiline_attributes ? '' : ' '}/>`);
	} else {
		child_context.write('>');
		block(child_context, node.fragment, state.preserve_whitespace > 0, true);
		child_context.write(`</${node.name}>`);
	}

	context.append(child_context);
}

/**
 * @param {AST.BaseElement} node
 * @param {Context} context
 * @param {AST.JSComment[]} comments
 * @param {{ preserve_whitespace: number }} state
 */
function print_element(node, context, comments, state) {
	const name = node.name.toLowerCase();
	const preserve =
		(node.type === 'RegularElement' || node.type === 'TitleElement') &&
		(name === 'pre' ||
			name === 'textarea' ||
			name === 'title' ||
			name === 'script' ||
			name === 'style');

	if (preserve) state.preserve_whitespace += 1;
	base_element(node, context, comments, state);
	if (preserve) state.preserve_whitespace -= 1;
}

/**
 * @param {AST.CSS.CSSComment[]} comments
 * @param {AST.JSComment[]} js_comments
 * @returns {Visitors<AST.SvelteNode>}
 */
function css_visitors(comments, js_comments) {
	let comment_index = 0;

	/** @param {number} end */
	const has_comment_before = (end) => comments[comment_index]?.start < end;

	/**
	 * @param {Context} context
	 * @param {AST.CSS.CSSComment} comment
	 */
	function write_comment(context, comment) {
		context.write(`/*${comment.value}*/`);
	}

	/**
	 * @param {Context} context
	 * @param {number} end
	 */
	function write_inline_comments(context, end) {
		let written = false;

		while (has_comment_before(end)) {
			if (written) context.write(' ');
			write_comment(context, comments[comment_index++]);
			written = true;
		}

		return written;
	}

	/**
	 * @param {Context} context
	 * @param {string} value
	 * @param {number} end
	 */
	function write_value(context, value, end) {
		let offset = 0;

		while (has_comment_before(end)) {
			const comment = comments[comment_index++];
			const position = Math.max(offset, Math.min(comment.position ?? 0, value.length));
			context.write(value.slice(offset, position));
			write_comment(context, comment);
			offset = position;
		}

		context.write(value.slice(offset));
	}

	/**
	 * @param {Context} context
	 * @param {Array<AST.CSS.Rule | AST.CSS.Atrule | AST.CSS.Declaration>} children
	 * @param {number} end
	 * @param {boolean} margins
	 */
	function print_children(context, children, end, margins) {
		let started = false;

		const separate = () => {
			if (!started) return;
			if (margins) context.margin();
			context.newline();
		};

		for (const child of children) {
			while (has_comment_before(child.start)) {
				separate();
				write_comment(context, comments[comment_index++]);
				started = true;
			}

			separate();
			context.visit(child);
			started = true;
		}

		while (has_comment_before(end)) {
			separate();
			write_comment(context, comments[comment_index++]);
			started = true;
		}
	}

	/**
	 * @param {AST.CSS.SelectorList} node
	 * @param {Context} context
	 * @param {boolean} multiline
	 */
	function print_selector_list(node, context, multiline) {
		let needs_separator = false;
		let remaining_selectors = node.children.length;

		for (const selector of node.children) {
			while (has_comment_before(selector.start)) {
				if (needs_separator) context.write(' ');
				write_comment(context, comments[comment_index++]);
				needs_separator = true;
			}

			if (needs_separator) {
				if (multiline) context.newline();
				else context.write(' ');
			}

			context.visit(selector);
			needs_separator = true;
			remaining_selectors -= 1;

			if (remaining_selectors > 0) context.write(',');
		}
	}

	return {
		Atrule(node, context) {
			context.write(`@${escape_identifier(node.name)}`);

			const prelude_end = node.block?.start ?? node.end;
			if (node.prelude || has_comment_before(prelude_end)) {
				context.write(' ');
				write_value(context, node.prelude, prelude_end);
			}

			if (node.block) {
				context.write(' ');
				context.visit(node.block);
			} else {
				context.write(';');
			}
		},

		AttributeSelector(node, context) {
			context.write(`[${escape_identifier(node.name)}`);
			if (node.matcher) {
				context.write(node.matcher);
				context.write(quote_attribute_value(/** @type {string} */ (node.value)));
				if (node.flags) context.write(` ${node.flags}`);
			}
			context.write(']');
		},

		Block(node, context) {
			context.write('{');

			if (node.children.length > 0 || has_comment_before(node.end)) {
				context.indent();
				context.newline();
				print_children(context, node.children, node.end, false);
				context.dedent();
				context.newline();
			}

			context.write('}');
		},

		ClassSelector(node, context) {
			context.write(`.${escape_identifier(node.name)}`);
		},

		ComplexSelector(node, context) {
			for (const selector of node.children) context.visit(selector);
		},

		Declaration(node, context) {
			context.write(`${node.property}: `);
			write_value(context, node.value, node.end);
			context.write(';');
		},

		IdSelector(node, context) {
			context.write(`#${escape_identifier(node.name)}`);
		},

		NestingSelector(node, context) {
			context.write('&');
		},

		Nth(node, context) {
			context.write(node.value);
		},

		Percentage(node, context) {
			context.write(node.value);
		},

		PseudoClassSelector(node, context) {
			context.write(`:${escape_identifier(node.name)}`);

			if (node.args) {
				context.write('(');
				context.visit(node.args);
				if (has_comment_before(node.end)) {
					context.write(' ');
					write_inline_comments(context, node.end);
				}
				context.write(')');
			}
		},

		PseudoElementSelector(node, context) {
			context.write(`::${escape_identifier(node.name)}`);
			if (node.args) {
				context.write('(');
				context.visit(node.args);
				if (has_comment_before(node.end)) {
					context.write(' ');
					write_inline_comments(context, node.end);
				}
				context.write(')');
			}
		},

		RelativeSelector(node, context) {
			if (node.combinator) {
				if (node.combinator.name === ' ') context.write(' ');
				else context.write(` ${node.combinator.name} `);
			}

			for (const selector of node.selectors) context.visit(selector);
		},

		Rule(node, context) {
			print_selector_list(node.prelude, context, true);
			context.write(' ');
			if (write_inline_comments(context, node.block.start)) context.write(' ');
			context.visit(node.block);
		},

		SelectorList(node, context) {
			print_selector_list(node, context, false);
		},

		StyleSheet(node, context) {
			context.write('<style');
			attributes(node, node.attributes, context, js_comments);
			context.write('>');

			if (node.children.length > 0 || node.comments.length > 0) {
				context.indent();
				context.newline();
				print_children(context, node.children, node.content.end, true);
				context.dedent();
				context.newline();
			}

			context.write('</style>');
		},

		TypeSelector(node, context) {
			if (node.namespace !== undefined) {
				context.write(node.namespace === '*' ? '*' : escape_identifier(node.namespace));
				context.write('|');
			}
			context.write(node.name === '*' ? node.name : escape_identifier(node.name));
		}
	};
}

/**
 * @param {AST.BindDirective | AST.ClassDirective | AST.LetDirective} node
 */
function is_shorthand(node) {
	return (
		node.expression?.type === 'Identifier' &&
		node.expression.name === node.name &&
		!node.expression.leadingComments?.length &&
		!node.expression.trailingComments?.length
	);
}

/**
 * Attribute values are printed inside double quotes, but the raw text is
 * preserved as written — and can contain `"` if the source used single quotes.
 * @param {AST.Text} node
 * @returns {AST.Text}
 */
function escape_attribute_text(node) {
	if (!node.raw.includes('"')) return node;
	return { ...node, raw: node.raw.replaceAll('"', '&quot;') };
}

/**
 * @param {AST.JSComment[]} comments
 * @param {{ preserve_whitespace: number }} state
 * @param {Map<AST.SnippetBlock, AST.JSComment[]>} snippet_comments
 * @returns {Visitors<AST.SvelteNode>}
 */
const svelte_visitors = (comments, state, snippet_comments) => ({
	Root(node, context) {
		let started = false;

		if (node.options) {
			context.write('<svelte:options');

			for (const attribute of node.options.attributes) {
				context.write(' ');
				context.visit(attribute);
			}

			context.write(' />');
			started = true;
		}

		for (const item of [node.module, node.instance, node.fragment, node.css]) {
			if (!item) continue;

			if (started && state.preserve_whitespace === 0) {
				context.margin();
				context.newline();
			}

			const child_context = context.new();
			child_context.visit(item);
			context.append(child_context);
			started = true;
		}
	},

	Script(node, context) {
		context.write('<script');
		attributes(node, node.attributes, context, comments);
		context.write('>');
		block(context, node.content);
		context.write('</script>');
	},

	Fragment(node, context) {
		if (state.preserve_whitespace > 0) {
			for (const child of node.nodes) {
				context.visit(child);
			}
			return;
		}

		const first = node.nodes[0];
		const last = node.nodes.at(-1);
		const has_surrounding_whitespace =
			first?.type === 'Text' &&
			regex_starts_with_whitespaces.test(first.raw) &&
			last?.type === 'Text' &&
			regex_ends_with_whitespaces.test(last.raw);

		/** @type {{ nodes: AST.SvelteNode[]; leading_whitespace: boolean }[]} */
		const items = [];

		/** @type {AST.SvelteNode[]} */
		let sequence = [];
		let leading_whitespace = false;

		const flush = () => {
			if (sequence.length > 0) {
				items.push({ nodes: sequence, leading_whitespace });
				sequence = [];
				leading_whitespace = false;
			}
		};

		for (let i = 0; i < node.nodes.length; i += 1) {
			const child_node = node.nodes[i];
			const prev = node.nodes[i - 1];
			const next = node.nodes[i + 1];

			if (child_node.type !== 'Text') {
				sequence.push(child_node);
				continue;
			}

			let raw = child_node.raw;

			// Like the compiler, trim fragment edges, but preserve whitespace inside
			// text and next to expressions. In particular, do not trim non-breaking spaces.
			if (i === 0) raw = raw.replace(regex_starts_with_whitespaces, '');
			if (i === node.nodes.length - 1) raw = raw.replace(regex_ends_with_whitespaces, '');
			if (raw === '') continue;

			// Only split sequences where there was collapsible whitespace already.
			// Inserting a newline between adjacent elements would introduce a space.
			if (prev?.type !== 'ExpressionTag' && regex_starts_with_whitespaces.test(raw)) {
				flush();
				leading_whitespace = true;
				raw = raw.replace(regex_starts_with_whitespaces, '');
			}

			const trailing_whitespace =
				next?.type !== 'ExpressionTag' && regex_ends_with_whitespaces.test(raw);

			if (trailing_whitespace) raw = raw.replace(regex_ends_with_whitespaces, '');
			if (raw !== '') sequence.push({ ...child_node, raw });

			if (trailing_whitespace) {
				flush();
				leading_whitespace = true;
			}
		}

		flush();

		let multiline = false;
		let width = 0;

		const child_contexts = items.map(({ nodes, leading_whitespace }) => {
			const child_context = context.new();

			for (const node of nodes) {
				child_context.visit(node);
				multiline ||= child_context.multiline;
			}

			width += child_context.measure() + (leading_whitespace ? 1 : 0);

			return { context: child_context, leading_whitespace };
		});

		multiline ||= width > LINE_BREAK_THRESHOLD;
		// Normally context.newline() also makes context.multiline true, but the below loop only
		// does that if we have more than one child context. If there's one long text block inside
		// with whitespace at the edges we wanna split that up, too.
		context.multiline ||= has_surrounding_whitespace && width > LINE_BREAK_THRESHOLD * 2;

		for (let i = 0; i < child_contexts.length; i += 1) {
			const prev = child_contexts[i];
			const next = child_contexts[i + 1];

			context.append(prev.context);

			if (next) {
				if (prev.context.multiline || next.context.multiline) {
					context.margin();
					context.newline();
				} else if (multiline) {
					context.newline();
				} else if (next.leading_whitespace) {
					context.write(' ');
				}
			}
		}
	},

	AnimateDirective(node, context) {
		context.write(`animate:${node.name}`);
		if (node.expression !== null) {
			context.write('={');
			context.visit(node.expression);
			context.write('}');
		}
	},

	AttachTag(node, context) {
		context.write('{@attach ');
		context.visit(node.expression);
		context.write('}');
	},

	Attribute(node, context) {
		context.write(node.name);

		if (node.value === true) return;

		context.write('=');

		if (Array.isArray(node.value)) {
			// `class="{x}"` and `class={x}` mean different things (only the latter goes
			// through `clsx`), so keep the quotes around a lone expression tag there
			const quoted =
				node.value.length > 1 || node.value[0].type === 'Text' || node.name === 'class';

			if (quoted) {
				context.write('"');
			}

			for (const chunk of node.value) {
				context.visit(chunk.type === 'Text' ? escape_attribute_text(chunk) : chunk);
			}

			if (quoted) {
				context.write('"');
			}
		} else {
			context.visit(node.value);
		}
	},

	AwaitBlock(node, context) {
		context.write(`{#await `);
		context.visit(node.expression);

		if (node.pending) {
			context.write('}');
			block(context, node.pending, state.preserve_whitespace > 0);
			if (node.then || node.catch) {
				context.write('{:');
			}
		} else {
			context.write(' ');
		}

		if (node.then) {
			context.write(node.value ? 'then ' : 'then');
			if (node.value) context.visit(node.value);
			context.write('}');

			block(context, node.then, state.preserve_whitespace > 0);

			if (node.catch) {
				context.write('{:');
			}
		}

		if (node.catch) {
			context.write(node.error ? 'catch ' : 'catch');
			if (node.error) context.visit(node.error);
			context.write('}');

			block(context, node.catch, state.preserve_whitespace > 0);
		}

		context.write('{/await}');
	},

	BindDirective(node, context) {
		context.write(`bind:${node.name}`);

		if (is_shorthand(node)) {
			// shorthand
			return;
		}

		context.write('={');

		if (node.expression.type === 'SequenceExpression') {
			context.visit(node.expression.expressions[0]);
			context.write(', ');
			context.visit(node.expression.expressions[1]);
		} else {
			context.visit(node.expression);
		}

		context.write('}');
	},

	ClassDirective(node, context) {
		context.write(`class:${node.name}`);
		if (node.expression !== null && !is_shorthand(node)) {
			context.write('={');
			context.visit(node.expression);
			context.write('}');
		}
	},

	Comment(node, context) {
		context.write('<!--' + node.data + '-->');
	},

	Component(node, context) {
		print_element(node, context, comments, state);
	},

	ConstTag(node, context) {
		context.write('{@const ');
		const declarators = node.declaration.declarations;
		for (let i = 0; i < declarators.length; i++) {
			if (i > 0) context.write(', ');
			context.visit(declarators[i]);
		}

		context.write('}');
	},

	DeclarationTag(node, context) {
		context.write('{');

		// This is duplicated from esrap's handling of VariableDeclaration,
		// which we need to do in order to omit the trailing semicolon that esrap would add.
		const open = context.new();
		const join = context.new();
		const child_context = context.new();

		context.append(child_context);

		child_context.write(`${node.declaration.kind} `);
		child_context.append(open);

		const declarations = node.declaration.declarations;
		let first = true;

		for (const d of declarations) {
			if (!first) child_context.append(join);
			first = false;

			child_context.visit(d);
		}

		const length = child_context.measure() + 2 * (declarations.length - 1);

		const multiline = child_context.multiline || (declarations.length > 1 && length > 50);

		if (multiline) {
			context.multiline = true;

			if (declarations.length > 1) open.indent();
			join.write(',');
			join.newline();
			if (declarations.length > 1) context.dedent();
		} else {
			join.write(', ');
		}

		context.write('}');
	},

	DebugTag(node, context) {
		context.write('{@debug ');
		let started = false;
		for (const identifier of node.identifiers) {
			if (started) {
				context.write(', ');
			}
			context.visit(identifier);
			started = true;
		}
		context.write('}');
	},

	EachBlock(node, context) {
		context.write('{#each ');
		context.visit(node.expression);

		if (node.context) {
			context.write(' as ');
			context.visit(node.context);
		}

		if (node.index) {
			context.write(`, ${node.index}`);
		}

		if (node.key) {
			context.write(' (');
			context.visit(node.key);
			context.write(')');
		}

		context.write('}');

		block(context, node.body, state.preserve_whitespace > 0);

		if (node.fallback) {
			context.write('{:else}');
			block(context, node.fallback, state.preserve_whitespace > 0);
		}

		context.write('{/each}');
	},

	ExpressionTag(node, context) {
		context.write('{');
		context.visit(node.expression);
		context.write('}');
	},

	HtmlTag(node, context) {
		context.write('{@html ');
		context.visit(node.expression);
		context.write('}');
	},

	IfBlock(node, context) {
		if (node.elseif) {
			context.write('{:else if ');
			context.visit(node.test);
			context.write('}');

			block(context, node.consequent, state.preserve_whitespace > 0);
		} else {
			context.write('{#if ');
			context.visit(node.test);
			context.write('}');

			block(context, node.consequent, state.preserve_whitespace > 0);
		}

		if (node.alternate !== null) {
			if (!(
				node.alternate.nodes.length === 1 &&
				node.alternate.nodes[0].type === 'IfBlock' &&
				node.alternate.nodes[0].elseif
			)) {
				context.write('{:else}');
				block(context, node.alternate, state.preserve_whitespace > 0);
			} else {
				context.visit(node.alternate);
			}
		}

		if (!node.elseif) {
			context.write('{/if}');
		}
	},

	KeyBlock(node, context) {
		context.write('{#key ');
		context.visit(node.expression);
		context.write('}');
		block(context, node.fragment, state.preserve_whitespace > 0);
		context.write('{/key}');
	},

	LetDirective(node, context) {
		context.write(`let:${node.name}`);
		if (node.expression !== null && !is_shorthand(node)) {
			context.write('={');
			context.visit(node.expression);
			context.write('}');
		}
	},

	OnDirective(node, context) {
		context.write(`on:${node.name}`);
		for (const modifier of node.modifiers) {
			context.write(`|${modifier}`);
		}
		if (node.expression !== null) {
			context.write('={');
			context.visit(node.expression);
			context.write('}');
		}
	},

	RegularElement(node, context) {
		print_element(node, context, comments, state);
	},

	RenderTag(node, context) {
		context.write('{@render ');
		context.visit(node.expression);
		context.write('}');
	},

	SlotElement(node, context) {
		print_element(node, context, comments, state);
	},

	SnippetBlock(node, context) {
		context.write('{#snippet ');
		context.visit(node.expression);

		if (node.typeParams) {
			context.write(`<${node.typeParams}>`);
		}

		context.write('(');

		for (let i = 0; i < node.parameters.length; i += 1) {
			if (i > 0) context.write(', ');
			context.visit(node.parameters[i]);
		}

		write_comments(context, snippet_comments.get(node));
		context.write(')}');
		block(context, node.body, state.preserve_whitespace > 0);
		context.write('{/snippet}');
	},

	SpreadAttribute(node, context) {
		context.write('{...');
		context.visit(node.expression);
		context.write('}');
	},

	StyleDirective(node, context) {
		context.write(`style:${node.name}`);
		for (const modifier of node.modifiers) {
			context.write(`|${modifier}`);
		}

		if (node.value === true) {
			return;
		}

		context.write('=');

		if (Array.isArray(node.value)) {
			context.write('"');

			for (const tag of node.value) {
				context.visit(tag.type === 'Text' ? escape_attribute_text(tag) : tag);
			}

			context.write('"');
		} else {
			context.visit(node.value);
		}
	},

	SvelteBody(node, context) {
		print_element(node, context, comments, state);
	},

	SvelteBoundary(node, context) {
		print_element(node, context, comments, state);
	},

	SvelteComponent(node, context) {
		context.write('<svelte:component');

		context.write(' this={');
		context.visit(node.expression);
		context.write('}');
		attributes(node, node.attributes, context, comments);
		if (node.fragment && node.fragment.nodes.length > 0) {
			context.write('>');
			block(context, node.fragment, state.preserve_whitespace > 0, true);
			context.write(`</svelte:component>`);
		} else {
			context.write(' />');
		}
	},

	SvelteDocument(node, context) {
		print_element(node, context, comments, state);
	},

	SvelteElement(node, context) {
		context.write('<svelte:element ');

		context.write('this={');
		context.visit(node.tag);
		context.write('}');
		attributes(node, node.attributes, context, comments);

		if (node.fragment && node.fragment.nodes.length > 0) {
			context.write('>');
			block(context, node.fragment, state.preserve_whitespace > 0);
			context.write(`</svelte:element>`);
		} else {
			context.write(' />');
		}
	},

	SvelteFragment(node, context) {
		print_element(node, context, comments, state);
	},

	SvelteHead(node, context) {
		print_element(node, context, comments, state);
	},

	SvelteSelf(node, context) {
		print_element(node, context, comments, state);
	},

	SvelteWindow(node, context) {
		print_element(node, context, comments, state);
	},

	Text(node, context) {
		context.write(node.raw);
		context.multiline ||= /[\r\n]/.test(node.raw);
	},

	TitleElement(node, context) {
		print_element(node, context, comments, state);
	},

	TransitionDirective(node, context) {
		const directive = node.intro && node.outro ? 'transition' : node.intro ? 'in' : 'out';
		context.write(`${directive}:${node.name}`);
		for (const modifier of node.modifiers) {
			context.write(`|${modifier}`);
		}
		if (node.expression !== null) {
			context.write('={');
			context.visit(node.expression);
			context.write('}');
		}
	},

	UseDirective(node, context) {
		context.write(`use:${node.name}`);
		if (node.expression !== null) {
			context.write('={');
			context.visit(node.expression);
			context.write('}');
		}
	}
});
