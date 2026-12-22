/** @import { AST, CompileError } from '#compiler' */
/** @import { Location } from 'locate-character' */
/** @import * as ESTree from 'estree' */
// @ts-expect-error acorn type definitions are borked in the release we use
import { isIdentifierStart, isIdentifierChar } from 'acorn';
import fragment from './state/fragment.js';
import { push_strict } from './state/element.js';
import * as e from '../../errors.js';
import * as w from '../../warnings.js';
import { walk } from 'zimmerframe';
import { create_fragment, disallow_children } from '../nodes.js';
import read_options from './read/options.js';
import { is_reserved } from '../../../utils.js';
import * as state from '../../state.js';
import { is_whitespace } from './utils/whitespace.js';
import { has_lf_line_breaks_only } from './acorn.js';

const regex_lang_attribute =
	/<!--[^]*?-->|<script\s+(?:[^>]*|(?:[^=>'"/]+=(?:"[^"]*"|'[^']*'|[^>\s]+)\s+)*)lang=(["'])?([^"' >]+)\1[^>]*>/g;

export class Parser {
	/**
	 * @readonly
	 * @type {string}
	 */
	template;

	/**
	 * Whether or not we're in loose parsing mode, in which
	 * case we try to continue parsing as much as possible
	 * @type {boolean}
	 */
	loose;

	/** */
	index = 0;

	/**
	 * @readonly
	 * @type {boolean}
	 */
	lf_only;

	/** @type {AST.CSS.CSSComment[]} */
	css_comments = [];

	/**
	 * Creates a minimal parser instance for CSS-only parsing.
	 * Skips Svelte component parsing setup.
	 * @param {string} source
	 * @returns {Parser}
	 */
	static forCss(source) {
		const parser = Object.create(Parser.prototype);
		parser.template = source;
		parser.index = 0;
		parser.loose = false;
		parser.css_comments = [];
		return parser;
	}

	/** Whether we're parsing in TypeScript mode */
	ts = false;

	/** @type {AST.TemplateNode[]} */
	stack = [];

	/** Ancestors that remain open in strict parsing after the first loose backtrack.
	 * @type {import('./state/element.js').StrictAncestor[] | undefined}
	 */
	strict_stack;

	/** Don't process tags a second time when loose parsing rewinds. */
	strict_index = 0;

	/** @type {AST.Root | undefined} */
	strict_root;

	/** @type {Map<string, number> | undefined} */
	open_tags;

	/** @type {Map<number, number> | undefined} */
	block_markers;

	/** @type {AST.Fragment[]} */
	fragments = [];

	/** @type {AST.Root} */
	root;

	/** @type {Record<string, boolean>} */
	meta_tags = {};

	/** @type {LastAutoClosedTag | undefined} */
	last_auto_closed_tag;

	/**
	 * @param {string} template
	 * @param {boolean} loose
	 * @param {CompileError[]} [errors]
	 * @param {boolean} [ts] Force TypeScript parsing when checking for a missing `lang="ts"`
	 */
	constructor(template, loose, errors, ts = false) {
		if (typeof template !== 'string') {
			throw new TypeError('Template must be a string');
		}

		this.loose = loose;
		this.errors = errors;
		this.template = template.trimEnd();
		this.lf_only = has_lf_line_breaks_only(this.template);

		let match_lang;

		do match_lang = regex_lang_attribute.exec(template);
		while (match_lang && match_lang[0][1] !== 's'); // ensure it starts with '<s' to match script tags

		regex_lang_attribute.lastIndex = 0; // reset matched index to pass tests - otherwise declare the regex inside the constructor

		this.ts = ts || match_lang?.[2] === 'ts';

		this.root = {
			css: null,
			js: [],
			// @ts-ignore
			start: null,
			// @ts-ignore
			end: null,
			type: 'Root',
			fragment: create_fragment(),
			options: null,
			comments: [],
			metadata: {
				ts: this.ts
			}
		};

		this.push(this.root);
		this.fragments.push(this.root.fragment);

		/** @type {ParserState} */
		let next = fragment;

		try {
			while (this.index < this.template.length) {
				next = next(this) || fragment;
			}
		} catch (error) {
			const err = /** @type {CompileError} */ (error);

			if (
				!this.ts &&
				!loose &&
				(err?.code === 'js_parse_error' || err?.code === 'expected_token')
			) {
				// Only suggest `lang="ts"` if it would make the component parse successfully.
				// Suppress warnings during the retry, including calls to the user's warningFilter.
				state.ignore_stack.push(new Set(w.codes));
				let ts = false;
				try {
					walk(/** @type {any} */ (new Parser(template, false, undefined, true).root), null, {
						_(node, { next }) {
							// Acorn also accepts Flow-style casts, which aren't valid TypeScript.
							if (node.type === 'TSTypeCastExpression') throw error;
							if (node.type.startsWith('TS')) ts = true;
							next();
						}
					});
				} catch {
					throw error;
				} finally {
					state.ignore_stack.pop();
				}

				if (!ts) throw error;

				const message =
					err.code === 'js_parse_error' ? err.message.split('\n')[0] : 'Unexpected token';
				e.js_parse_error(err.position?.[0] ?? null, {
					message: `${message} (did you forget to add \`lang="ts"\`?)`
				});
			}

			throw error;
		}

		const strict = this.strict_stack?.at(-1);
		const unclosed = strict?.node ?? this.current();
		if (unclosed.type !== 'Root') {
			const bounds = { start: unclosed.start, end: unclosed.start + 1 };
			const name = strict
				? strict.regular
				: unclosed.type === 'RegularElement'
					? unclosed.name
					: null;
			if (name !== null) {
				this.recover(e.element_unclosed, bounds, { name });
			} else {
				this.recover(e.block_unclosed, bounds);
			}
		}
		if (this.stack.length > 1) this.current().end = this.index;

		if (next !== fragment) {
			e.unexpected_eof(this.index);
		}

		this.root.start = 0;
		this.root.end = template.length;

		const options_index = this.root.fragment.nodes.findIndex(
			/** @param {any} thing */
			(thing) => thing.type === 'SvelteOptions'
		);
		if (options_index !== -1) {
			const options = /** @type {AST.SvelteOptionsRaw} */ (this.root.fragment.nodes[options_index]);
			this.root.fragment.nodes.splice(options_index, 1);
			this.root.options = read_options(options);

			disallow_children(options);

			// We need this for the old AST format
			Object.defineProperty(this.root.options, '__raw__', {
				value: options,
				enumerable: false
			});
		}
	}

	/** @param {unknown} error */
	report(error) {
		if (!(error instanceof Error) || error.name !== 'CompileError' || !('code' in error)) return;
		// Further errors may be a consequence of the first recovery.
		if (this.errors?.length === 0) this.errors.push(/** @type {CompileError} */ (error));
	}

	/**
	 * @template {any[]} T
	 * @param {(...args: T) => never} fail
	 * @param {T} args
	 */
	recover(fail, ...args) {
		if (!this.loose) fail(...args);
		if (this.errors?.length === 0) {
			try {
				fail(...args);
			} catch (error) {
				this.report(error);
			}
		}
	}

	current() {
		return this.stack[this.stack.length - 1];
	}

	/**
	 * @param {string} str
	 * @param {boolean} required
	 * @param {boolean} required_in_loose
	 */
	eat(str, required = false, required_in_loose = true) {
		if (this.match(str)) {
			this.index += str.length;
			return true;
		}

		if (required) {
			if (required_in_loose) e.expected_token(this.index, { token: str });
			this.recover(e.expected_token, this.index, { token: str });
		}

		return false;
	}

	/** @param {string} str */
	match(str) {
		const length = str.length;
		if (length === 1) {
			// more performant than slicing
			return this.template[this.index] === str;
		}

		return this.template.startsWith(str, this.index);
	}

	/**
	 * Match a regex at the current index
	 * @param {RegExp} pattern  Should have the sticky (`y`) flag so that it only matches at the current index
	 */
	match_regex(pattern) {
		pattern.lastIndex = this.index;
		const match = pattern.exec(this.template);
		if (!match || match.index !== this.index) return null;

		return match[0];
	}

	allow_whitespace() {
		while (
			this.index < this.template.length &&
			is_whitespace(this.template.charCodeAt(this.index))
		) {
			this.index++;
		}
	}

	/**
	 * Search for a regex starting at the current index and return the result if it matches
	 * @param {RegExp} pattern  Should have a ^ anchor at the start so the regex doesn't search past the beginning, resulting in worse performance
	 */
	read(pattern) {
		const result = this.match_regex(pattern);
		if (result) this.index += result.length;
		return result;
	}

	/**
	 * @returns {ESTree.Identifier & { start: number, end: number, loc: { start: Location, end: Location } }}
	 */
	read_identifier() {
		const start = this.index;
		let end = start;
		let name = '';

		const code = /** @type {number} */ (this.template.codePointAt(this.index));

		if (isIdentifierStart(code, true)) {
			end += code <= 0xffff ? 1 : 2;

			while (end < this.template.length) {
				const code = /** @type {number} */ (this.template.codePointAt(end));

				if (!isIdentifierChar(code, true)) break;
				end += code <= 0xffff ? 1 : 2;
			}

			name = this.template.slice(start, end);
			this.index = end;

			if (is_reserved(name)) {
				e.unexpected_reserved_word(start, { word: name });
			}
		}

		return {
			type: 'Identifier',
			name,
			start,
			end,
			loc: {
				start: state.locator(start),
				end: state.locator(end)
			}
		};
	}

	/** @param {string} delimiter */
	read_until(delimiter) {
		if (this.index >= this.template.length) {
			this.recover(e.unexpected_eof, this.template.length);
			return '';
		}

		const start = this.index;
		const index = this.template.indexOf(delimiter, start);

		if (index !== -1) {
			this.index = index;
			return this.template.slice(start, this.index);
		}

		this.index = this.template.length;
		return this.template.slice(start);
	}

	/** @param {RegExp} pattern */
	read_until_regex(pattern) {
		if (this.index >= this.template.length) {
			this.recover(e.unexpected_eof, this.template.length);
			return '';
		}

		const start = this.index;
		const match = pattern.exec(this.template.slice(start));

		if (match) {
			this.index = start + match.index;
			return this.template.slice(start, this.index);
		}

		this.index = this.template.length;
		return this.template.slice(start);
	}

	require_whitespace() {
		if (!is_whitespace(this.template.charCodeAt(this.index))) {
			e.expected_whitespace(this.index);
		}

		this.index++;
		this.allow_whitespace();
	}

	/**
	 * Don't discard a block that can still be continued or closed unless the tag
	 * matches an outer element. Index once rather than scanning on every stray tag.
	 * @param {string} name
	 */
	keep_block(name) {
		if (!this.block_markers) {
			// A marker in a later, independent block doesn't close this one.
			// `{:else if}` continues the current block but starts a new IfBlock node.
			this.block_markers = new Map();
			const blocks = [];
			const markers = /<!--|-->|\{\s*(#(?=[a-z]+\s)|:else\s+if\b|:|\/(?=[a-z]+\s*}))/g;
			let in_comment = false;
			for (const match of this.template.matchAll(markers)) {
				const marker = match[1];
				if (!marker) {
					in_comment = match[0] === '<!--';
					continue;
				}
				if (in_comment) continue;

				if (marker !== '#') {
					const start = marker === ':' ? blocks.at(-1) : blocks.pop();
					if (start !== undefined) this.block_markers.set(start, match.index);
				}
				if (marker === '#' || marker.startsWith(':else')) blocks.push(match.index);
			}
		}
		if ((this.block_markers.get(this.current().start) ?? -1) < this.index) return false;

		if (!this.open_tags) {
			this.open_tags = new Map();
			for (const node of this.stack) {
				if ('name' in node) this.open_tags.set(node.name, (this.open_tags.get(node.name) ?? 0) + 1);
			}
		}
		return !this.open_tags.get(name);
	}

	/** @param {AST.TemplateNode} node */
	push(node) {
		this.stack.push(node);
		if (this.open_tags && 'name' in node) {
			this.open_tags.set(node.name, (this.open_tags.get(node.name) ?? 0) + 1);
		}
		if (this.strict_stack && node.start >= this.strict_index) push_strict(this.strict_stack, node);
	}

	pop() {
		const node = this.stack.pop();
		if (this.open_tags && node && 'name' in node) {
			this.open_tags.set(node.name, /** @type {number} */ (this.open_tags.get(node.name)) - 1);
		}
		if (
			this.strict_stack &&
			this.index > this.strict_index &&
			this.strict_stack.at(-1)?.node === node
		) {
			this.strict_stack.pop();
		}

		// An else-if shares its fragment stack entry with the enclosing if.
		if (node?.type === 'IfBlock' && node.elseif) return node;

		const fragment = this.fragments.pop();
		if (fragment?.metadata.transparent && fragment.nodes.some((n) => n.type === 'DeclarationTag')) {
			fragment.metadata.transparent = false;
		}
		return node;
	}

	/**
	 * @template {AST.Fragment['nodes'][number]} T
	 * @param {T} node
	 * @returns {T}
	 */
	append(node) {
		this.fragments.at(-1)?.nodes.push(node);
		return node;
	}
}

/**
 * @param {string} template
 * @param {boolean} [loose]
 * @param {CompileError[]} [errors]
 * @returns {AST.Root}
 */
export function parse(template, loose = false, errors) {
	state.set_source(template);

	const parser = new Parser(template, loose, errors);
	return parser.root;
}

/** @typedef {(parser: Parser) => ParserState | void} ParserState */

/** @typedef {Object} LastAutoClosedTag
 * @property {string} tag
 * @property {string} reason
 * @property {number} depth
 */
