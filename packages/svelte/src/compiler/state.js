/** @import { Location } from 'locate-character' */
/** @import { CompileOptions } from './types' */
/** @import { AST, Warning } from '#compiler' */
import { getLocator } from 'locate-character';
import { sanitize_location } from '../utils.js';
import { get_relative_path } from './utils/mapped_code.js';

/** @typedef {{ start?: number, end?: number }} NodeLike */

/** @type {Warning[]} */
export let warnings = [];

/**
 * The filename relative to the rootDir (if specified).
 * This should not be used in the compiler output except in dev mode
 * @type {string}
 */
export let filename;

/**
 * This is the fallback used when no filename is specified.
 */
export const UNKNOWN_FILENAME = '(unknown)';

/**
 * The name of the component that is used in the `export default function ...` statement.
 */
export let component_name = '<unknown>';

/**
 * The original source code
 * @type {string}
 */
export let source;

/**
 * The source code split into lines, initialized when a diagnostic needs a code frame
 * @type {string[] | undefined}
 */
let source_lines;

export function get_source_lines() {
	return (source_lines ??= source.split('\n'));
}

/**
 * True if compiling with `dev: true`
 * @type {boolean}
 */
export let dev;

export let runes = false;

/**
 * The custom renderer for the component currently being compiled:
 * - `string`: the renderer module path (the component uses a custom renderer)
 * - `null`: the custom renderer feature is enabled but this component renders to the DOM
 * - `undefined`: the custom renderer feature is off
 * @type {string | null | undefined}
 */
export let custom_renderer = undefined;

/** @type {(index: number) => Location} */
export let locator;

/** @param {string} value */
export function set_source(value) {
	source = value;
	source_lines = undefined;

	const l = getLocator(source, { offsetLine: 1 });

	locator = (i) => {
		const loc = l(i);
		if (!loc) throw new Error('An impossible situation occurred');

		return loc;
	};
}

/**
 * @param {AST.SvelteNode & { start?: number | undefined }} node
 */
export function locate_node(node) {
	const loc = locator(/** @type {number} */ (node.start));
	return `${sanitize_location(filename)}:${loc?.line}:${loc.column}`;
}

/** @type {NonNullable<CompileOptions['warningFilter']>} */
export let warning_filter;

/**
 * The current stack of ignored warnings
 * @type {Set<string>[]}
 */
export let ignore_stack = [];

/**
 * For each node the list of warnings that should be ignored for that node.
 * Exists in addition to `ignore_stack` because not all warnings are emitted
 * while the stack is being built.
 * @type {Map<AST.SvelteNode | NodeLike, Set<string>[]>}
 */
export let ignore_map = new Map();

/**
 * Cached snapshot of the ignore_stack. Only re-created when the stack changes
 * (i.e. when push_ignore or pop_ignore is called), avoiding a structuredClone
 * on every node visit during analysis.
 * @type {Set<string>[] | null}
 */
let cached_ignore_snapshot = null;

/**
 * Returns a snapshot of the current ignore_stack, reusing a cached copy
 * when the stack hasn't changed since the last call.
 * @returns {Set<string>[]}
 */
export function get_ignore_snapshot() {
	if (cached_ignore_snapshot === null) {
		cached_ignore_snapshot = ignore_stack.map((s) => new Set(s));
	}
	return cached_ignore_snapshot;
}

/**
 * @param {string[]} ignores
 */
export function push_ignore(ignores) {
	const next = new Set([...(ignore_stack.at(-1) || []), ...ignores]);
	ignore_stack.push(next);
	cached_ignore_snapshot = null;
}

export function pop_ignore() {
	ignore_stack.pop();
	cached_ignore_snapshot = null;
}

/**
 * @param {AST.SvelteNode | NodeLike} node
 * @param {typeof import('../constants.js').IGNORABLE_RUNTIME_WARNINGS[number]} code
 * @returns
 */
export function is_ignored(node, code) {
	return dev && !!ignore_map.get(node)?.some((codes) => codes.has(code));
}

/**
 * Call this to reset the compiler state. Should be called before each compilation.
 * @param {{ warning?: (warning: Warning) => boolean; filename: string | undefined }} state
 */
export function reset(state) {
	dev = false;
	runes = false;
	custom_renderer = undefined;
	component_name = UNKNOWN_FILENAME;
	source = '';
	source_lines = undefined;
	filename = (state.filename ?? UNKNOWN_FILENAME).replace(/\\/g, '/');
	warning_filter = state.warning ?? (() => true);
	warnings = [];
}

/**
 * Adjust the compiler state based on the provided state object.
 * Call this after parsing and basic analysis happened.
 * @param {{
 *   dev: boolean;
 *   component_name?: string;
 *   rootDir?: string;
 *   runes: boolean;
 *   custom_renderer?: string | null | undefined;
 * }} state
 */
export function adjust(state) {
	const root_dir = state.rootDir?.replace(/\\/g, '/');

	dev = state.dev;
	runes = state.runes;
	custom_renderer = state.custom_renderer;
	component_name = state.component_name ?? UNKNOWN_FILENAME;

	if (typeof root_dir === 'string') {
		const directory = root_dir.replace(/\/+$/, '') + '/';
		const root_pattern = /^(?:[a-z]:(?=\/)|\/\/[^/]+\/[^/]+(?=\/|$)|\/(?!\/))/i;
		const root = root_dir.match(root_pattern)?.[0];
		const file_root = filename.match(root_pattern)?.[0];

		if (
			root_dir === '' ||
			(root === file_root &&
				(filename === root_dir ||
					filename.startsWith(root_dir.endsWith('/') ? root_dir : root_dir + '/')))
		) {
			filename = filename.slice(root_dir.length).replace(/^\//, '');
		} else if (
			root &&
			file_root &&
			root.toLowerCase() === file_root.toLowerCase() &&
			!/(?:^|\/)\.{1,2}(?:\/|$)|\/\//.test(directory.slice(root.length))
		) {
			filename = get_relative_path(directory, root + filename.slice(file_root.length));
		}
	}

	ignore_stack = [];
	ignore_map = new Map(); // faster than .clear()
	cached_ignore_snapshot = null;
}
