/** @import { Comment, Pattern, Program, Statement } from 'estree' */
/** @import { AST } from '#compiler' */
/** @import { Parser } from './index.js' */
import * as acorn from 'acorn';
import { walk } from 'zimmerframe';
import { tsPlugin } from '@sveltejs/acorn-typescript';
import * as e from '../../errors.js';
import { locator } from '../../state.js';
import { extract_identifiers } from '../../utils/ast.js';

class JSParser extends /** @type {any} */ (acorn.Parser) {
	/**
	 * @param {any} options
	 * @param {string} input
	 * @param {number} [start]
	 */
	constructor(options, input, start) {
		super(options, input, start);
		// acorn builds the options with computed keys, which leaves them in slow dictionary mode.
		// A spread copy is fast. This runs before the plugin constructors, so they only see the copy
		/** @type {Record<string, any>} */
		this.options = { .../** @type {any} */ (this).options };
	}

	/**
	 * acorn adds the line and column to the message, and counts all lines before `pos` to do so.
	 * That is slow, since errors are also how it finds out that something isn't a type or an arrow function
	 * @param {number} pos
	 * @param {string} message
	 */
	raise(pos, message) {
		throw Object.assign(new SyntaxError(message), { pos });
	}
}

JSParser.prototype.raiseRecoverable = JSParser.prototype.raise;

class TSParser extends JSParser.extend(tsPlugin()) {
	/** Whether this is the expression of an `{#each}` block */
	each = false;

	/**
	 * In `{#each x as { y = z }}`, `{ y = z }` is not a type, so the expression ends before the `as`
	 * @param {any} left
	 * @param {number} start
	 * @param {any} loc
	 * @param {number} precedence
	 * @param {any} for_init
	 */
	parseExprOp(left, start, loc, precedence, for_init) {
		if (!this.each || !this.isContextual('as')) {
			return super.parseExprOp(left, start, loc, precedence, for_init);
		}

		const { node } = this.tryParse(() => super.parseExprOp(left, start, loc, precedence, for_init));
		return node ?? left;
	}
}

/**
 * @typedef {Comment & {
 *   start: number;
 *   end: number;
 * }} CommentWithLocation
 */

/**
 * @param {string} source
 * @param {AST.JSComment[]} comments
 * @param {boolean} typescript
 * @param {boolean} [is_script]
 * @param {number} [index] where the script starts: the comments before it are not its own
 */
export function parse(source, comments, typescript, is_script, index = 0) {
	const acorn = typescript ? TSParser : JSParser;

	const { onComment, add_comments } = get_comment_handlers(
		source,
		/** @type {CommentWithLocation[]} */ (comments),
		index
	);

	const parse_statement = acorn.prototype.parseStatement;

	// If we're dealing with a <script> then it might contain an export
	// for something that doesn't exist directly inside but is inside the
	// component instead, so we need to ensure that Acorn doesn't throw
	// an error in these cases
	if (is_script) {
		// @ts-ignore
		acorn.prototype.parseStatement = function (...args) {
			const v = parse_statement.call(this, ...args);
			// @ts-ignore
			this.undefinedExports = {};
			return v;
		};
	}

	try {
		const ast = acorn.parse(source, {
			onComment,
			sourceType: 'module',
			ecmaVersion: 16,
			locations: true
		});

		add_comments(ast);

		return /** @type {Program} */ (ast);
	} catch (err) {
		// TODO the `return` is necessary for TS<7 due to a bug; otherwise
		// the `finally` block is regarded as unreachable
		return handle_parse_error(err);
	} finally {
		if (is_script) {
			acorn.prototype.parseStatement = parse_statement;
		}
	}
}

/**
 * @param {Parser} parser
 * @param {number} index
 * @returns {acorn.Expression & { leadingComments?: CommentWithLocation[]; trailingComments?: CommentWithLocation[]; }}
 */
export function parse_expression_at(parser, index) {
	return parse_at(parser, index, (p) => p.parseExpression(), true);
}

/**
 * Like `parse_expression_at`, but an empty (or comment-only) expression is shorthand for `undefined`
 * @param {Parser} parser
 * @param {number} index
 * @returns {acorn.Expression}
 */
export function parse_optional_expression_at(parser, index) {
	const read = (/** @type {any} */ p) => {
		if (p.type !== acorn.tokTypes.braceR) return p.parseExpression();

		const node = p.startNode();
		node.name = 'undefined';
		return p.finishNodeAt(node, 'Identifier', p.start, p.startLoc);
	};

	return parse_at(parser, index, read, true);
}

/**
 * Parses the expression of an `{#each}` block
 * @param {Parser} parser
 * @param {number} index
 * @returns {acorn.Expression}
 */
export function parse_each_expression_at(parser, index) {
	const read = (/** @type {any} */ p) => {
		if (parser.ts) p.each = true;
		return p.parseExpression();
	};

	return parse_at(parser, index, read, true);
}

/**
 * @param {Parser} parser
 * @param {number} index
 * @returns {Statement}
 */
export function parse_statement_at(parser, index) {
	return parse_at(parser, index, (p) => p.parseStatement(null, true, Object.create(null)));
}

/**
 * Parses a destructuring pattern, without its type annotation
 * @param {Parser} parser
 * @param {number} index
 * @returns {Pattern & { end: number }}
 */
export function parse_pattern_at(parser, index) {
	return parse_at(parser, index, (p) => {
		const node = p.parseBindingAtom();
		p.checkLValPattern(node);
		check_bindings(p, [node]);
		return node;
	});
}

/**
 * Parses a type annotation, starting at its `:`
 * @param {Parser} parser
 * @param {number} index
 * @returns {{ typeAnnotation: any, end: number }}
 */
export function parse_type_annotation_at(parser, index) {
	return parse_at(parser, index, (p) => p.tsParseTypeAnnotation());
}

/**
 * Parses the type parameters of a snippet, starting at `<`
 * @param {Parser} parser
 * @param {number} index
 * @returns {{ end: number }}
 */
export function parse_type_parameters_at(parser, index) {
	return parse_at(parser, index, (p) => p.tsParseTypeParameters(p.tsParseConstModifier));
}

/**
 * Parses the parameters of a function, starting at `(`
 * @param {Parser} parser
 * @param {number} index
 * @returns {{ params: Pattern[], end: number }}
 */
export function parse_parameters_at(parser, index) {
	return parse_at(parser, index, (p) => {
		const node = p.startNode();
		p.parseFunctionParams(node);
		p.checkParams(node, false);
		check_bindings(p, node.params);
		return p.finishNode(node, 'ArrowFunctionExpression');
	});
}

/**
 * acorn-typescript allows `this` and optional parameters in destructuring patterns
 * @param {any} p
 * @param {Pattern[]} patterns
 */
function check_bindings(p, patterns) {
	for (const pattern of patterns) {
		const binding = pattern.type === 'AssignmentPattern' ? pattern.left : pattern;

		for (const id of /** @type {any[]} */ (extract_identifiers(binding))) {
			if (id.name === 'this') p.raise(id.start, `Unexpected keyword 'this'`);
			if (id.optional && id !== binding) {
				p.raise(id.start, 'A binding element cannot be optional');
			}
		}
	}
}

/**
 * This is like `parseExpressionAt`, but for everything else acorn can read
 * @param {Parser} parser
 * @param {number} index
 * @param {(p: any) => any} read `any`, because acorn's parse methods aren't in its public types
 * @param {boolean} [preserve_parens]
 */
function parse_at(parser, index, read, preserve_parens = false) {
	const acorn = /** @type {any} */ (parser.ts ? TSParser : JSParser);
	const source = parser.template;

	const { onComment, add_comments } = get_comment_handlers(source, parser.root.comments, index);

	try {
		const p = new acorn(
			{
				onComment,
				sourceType: 'module',
				ecmaVersion: 16,
				locations: true,
				preserveParens: preserve_parens,
				startLocation: start_location(parser, index)
			},
			source,
			index
		);
		p.nextToken();
		const node = read(p);
		add_comments(node);
		return node;
	} catch (err) {
		// Something that runs to the end of the source (e.g. an unterminated declaration tag)
		// is an EOF, not a stray token; preserve the friendlier `unexpected_eof` diagnostic.
		if (/** @type {any} */ (err).pos === source.length) e.unexpected_eof(source.length);
		handle_parse_error(err);
	}
}

const regex_non_lf_line_break = /\r(?!\n)|[\u2028\u2029]/;

/**
 * Without `startLocation`, acorn counts the lines before `index` on every call
 * @param {Parser} parser
 * @param {number} index
 */
function start_location(parser, index) {
	return parser.lf_only ? locator(index) : undefined;
}

/**
 * acorn breaks lines on bare `\r`, `\u2028` and `\u2029`, which the locator doesn't
 * @param {string} template
 */
export function has_lf_line_breaks_only(template) {
	return !regex_non_lf_line_break.test(template);
}

/**
 * @param {any} err
 * @returns {never}
 */
function handle_parse_error(err) {
	e.js_parse_error(err.pos, { message: err.message });
}

/**
 * @param {acorn.Expression} node
 * @param {string} source
 * @returns {acorn.Expression}
 */
export function remove_parens(node, source) {
	// a `ParenthesizedExpression` starts with a `(` inside the node: without one, there is nothing to walk
	let i = /** @type {number} */ (node.start);
	const end = /** @type {number} */ (node.end);
	while (i < end && source.charCodeAt(i) !== 40) i += 1;
	if (i === end) return node;

	return walk(node, null, {
		ParenthesizedExpression(node, context) {
			const expression = /** @type {any} */ (context.visit(node.expression));
			const { leadingComments, trailingComments } = /** @type {any} */ (node);

			// keep the comments attached to the parentheses, like `/* a */` in `{/* a */ (value)}`
			if (leadingComments) {
				expression.leadingComments = [...leadingComments, ...(expression.leadingComments ?? [])];
			}

			if (trailingComments) {
				expression.trailingComments = [...(expression.trailingComments ?? []), ...trailingComments];
			}

			return expression;
		}
	});
}

/**
 * Acorn doesn't add comments to the AST by itself. This factory returns the capabilities
 * to add them after the fact. They are needed in order to support `svelte-ignore` comments
 * in JS code and so that `prettier-plugin-svelte` doesn't remove all comments when formatting.
 * @param {string} source
 * @param {CommentWithLocation[]} comments
 * @param {number} index
 */
function get_comment_handlers(source, comments, index = 0) {
	let trailing_end = -1;
	let trailing_start = 0;

	/**
	 * Cache the permitted suffix before the pending comment. Failed checks must also be
	 * constant-time for ancestors, even when a long whitespace gap ends in a newline.
	 * @param {number} start
	 * @param {number} end
	 */
	function only_trailing(start, end) {
		if (end !== trailing_end) {
			trailing_end = end;
			trailing_start = end;

			while (trailing_start > 0) {
				const code = source.charCodeAt(trailing_start - 1);
				if (code !== 44 && code !== 41 && code !== 32 && code !== 9) break;
				trailing_start -= 1;
			}
		}

		return start >= trailing_start;
	}

	return {
		/**
		 * @param {boolean} block
		 * @param {string} value
		 * @param {number} start
		 * @param {number} end
		 * @param {import('acorn').Position} [start_loc]
		 * @param {import('acorn').Position} [end_loc]
		 */
		onComment: (block, value, start, end, start_loc, end_loc) => {
			if (block && /\n/.test(value)) {
				let a = start;
				while (a > 0 && source[a - 1] !== '\n') a -= 1;

				let b = a;
				while (/[ \t]/.test(source[b])) b += 1;

				const indentation = source.slice(a, b);
				value = value.replace(new RegExp(`^${indentation}`, 'gm'), '');
			}

			comments.push({
				type: block ? 'Block' : 'Line',
				value,
				start,
				end,
				loc: {
					start: /** @type {import('acorn').Position} */ (start_loc),
					end: /** @type {import('acorn').Position} */ (end_loc)
				}
			});
		},

		/** @param {acorn.Node & { leadingComments?: CommentWithLocation[]; trailingComments?: CommentWithLocation[]; }} ast */
		add_comments(ast) {
			// comments arrive in source order: if the last one is before `index`, all of them are
			if (comments.length === 0 || comments[comments.length - 1].start < index) return;

			comments = comments
				.filter((comment) => comment.start >= index)
				.map(({ type, value, start, end }) => ({ type, value, start, end }));

			walk(ast, null, {
				_(node, { next, path }) {
					let comment;

					while (comments[0] && comments[0].start < node.start) {
						comment = /** @type {CommentWithLocation} */ (comments.shift());
						(node.leadingComments ||= []).push(comment);
					}

					if (comments.length > 0) next();

					if (comments[0]) {
						const parent = /** @type {any} */ (path.at(-1));

						if (parent === undefined || node.end !== parent.end) {
							const is_last_in_body =
								((parent?.type === 'BlockStatement' || parent?.type === 'Program') &&
									parent.body.indexOf(node) === parent.body.length - 1) ||
								(parent?.type === 'ArrayExpression' &&
									parent.elements.indexOf(node) === parent.elements.length - 1) ||
								(parent?.type === 'ObjectExpression' &&
									parent.properties.indexOf(node) === parent.properties.length - 1);

							if (is_last_in_body) {
								// Special case: There can be multiple trailing comments after the last node in a block,
								// and they can be separated by newlines
								while (comments.length) {
									const comment = comments[0];
									if (parent && comment.start >= parent.end) break;

									(node.trailingComments ||= []).push(comment);
									comments.shift();
								}
							} else if (
								node.end <= comments[0].start &&
								only_trailing(node.end, comments[0].start)
							) {
								node.trailingComments = [/** @type {CommentWithLocation} */ (comments.shift())];
							}
						}
					}
				}
			});

			// Special case: Trailing comments after the root node (which can only happen for expression tags or for Program nodes).
			// Adding them ensures that we can later detect the end of the expression tag correctly.
			if (comments.length > 0 && (comments[0].start >= ast.end || ast.type === 'Program')) {
				(ast.trailingComments ||= []).push(...comments.splice(0));
			}
		}
	};
}
