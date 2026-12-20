/** @import { Processed, Preprocessor, MarkupPreprocessor, PreprocessorGroup } from './public.js' */
/** @import { SourceUpdate, Source } from './private.js' */
/** @import { DecodedSourceMap, RawSourceMap } from '@jridgewell/remapping' */
import { tokenizer, tokTypes } from 'acorn';
import { getLocator } from 'locate-character';
import {
	MappedCode,
	parse_attached_sourcemap,
	sourcemap_add_offset,
	combine_sourcemaps,
	get_basename
} from '../utils/mapped_code.js';
import { decode_map } from './decode_sourcemap.js';
import { perform_replacements, slice_source } from './replace_in_code.js';

/**
 * Represents intermediate states of the preprocessing.
 * Implements the Source interface.
 */
class PreprocessResult {
	/** @type {string} */
	source;

	/** @type {string | undefined} The filename passed as-is to preprocess */
	filename;

	// sourcemap_list is sorted in reverse order from last map (index 0) to first map (index -1)
	// so we use sourcemap_list.unshift() to add new maps
	// https://github.com/jridgewell/sourcemaps/tree/main/packages/remapping#multiple-transformations-of-a-file

	/**
	 * @default []
	 * @type {Array<DecodedSourceMap | RawSourceMap>}
	 */
	sourcemap_list = [];

	/**
	 * @default []
	 * @type {string[]}
	 */
	dependencies = [];

	/**
	 * @type {string | null} last part of the filename, as used for `sources` in sourcemaps
	 */
	file_basename = /** @type {any} */ (undefined);

	/**
	 * @type {ReturnType<typeof getLocator>}
	 */
	get_location = /** @type {any} */ (undefined);

	/**
	 * @param {string} source
	 * @param {string} [filename]
	 */
	constructor(source, filename) {
		this.source = source;
		this.filename = filename;
		this.update_source({ string: source });
		// preprocess source must be relative to itself or equal null
		this.file_basename = filename == null ? null : get_basename(filename);
	}

	/**
	 * @param {SourceUpdate} opts
	 */
	update_source({ string: source, map, dependencies }) {
		if (source != null) {
			this.source = source;
			this.get_location = getLocator(source);
		}
		if (map) {
			this.sourcemap_list.unshift(map);
		}
		if (dependencies) {
			this.dependencies.push(...dependencies);
		}
	}

	/**
	 * @returns {Processed}
	 */
	to_processed() {
		// Combine all the source maps for each preprocessor function into one
		// @ts-expect-error TODO there might be a bug in hiding here
		const map = combine_sourcemaps(this.file_basename, this.sourcemap_list);
		return {
			// TODO return separated output, in future version where svelte.compile supports it:
			// style: { code: styleCode, map: styleMap },
			// script { code: scriptCode, map: scriptMap },
			// markup { code: markupCode, map: markupMap },
			code: this.source,
			dependencies: [...new Set(this.dependencies)],
			// @ts-expect-error TODO there might be a bug in hiding here
			map,
			toString: () => this.source
		};
	}
}
/**
 * Convert preprocessor output for the tag content into MappedCode
 * @param {Processed} processed
 * @param {{ line: number; column: number; }} location
 * @param {string} file_basename
 * @returns {MappedCode}
 */
function processed_content_to_code(processed, location, file_basename) {
	// Convert the preprocessed code and its sourcemap to a MappedCode

	/**
	 * @type {DecodedSourceMap | undefined}
	 */
	let decoded_map = undefined;
	if (processed.map) {
		decoded_map = decode_map(processed);
		// decoded map may not have sources for empty maps like `{ mappings: '' }`
		if (decoded_map?.sources) {
			// offset only segments pointing at original component source
			const source_index = decoded_map.sources.indexOf(file_basename);
			if (source_index !== -1) {
				sourcemap_add_offset(decoded_map, location, source_index);
			}
		}
	}
	return MappedCode.from_processed(processed.code, decoded_map);
}
/**
 * Given the whole tag including content, return a `MappedCode`
 * representing the tag content replaced with `processed`.
 * @param {Processed} processed
 * @param {'style' | 'script'} tag_name
 * @param {string} original_attributes
 * @param {string} generated_attributes
 * @param {Source} source
 * @returns {MappedCode}
 */
function processed_tag_to_code(
	processed,
	tag_name,
	original_attributes,
	generated_attributes,
	source
) {
	const { file_basename, get_location } = source;

	/**
	 * @param {string} code
	 * @param {number} offset
	 */
	const build_mapped_code = (code, offset) =>
		MappedCode.from_source(slice_source(code, offset, source));

	// To map the open/close tag and content starts positions correctly, we need to
	// differentiate between the original attributes and the generated attributes:
	// `source` contains the original attributes and its get_location maps accordingly.
	const original_tag_open = `<${tag_name}${original_attributes}>`;
	const tag_open = `<${tag_name}${generated_attributes}>`;
	/** @type {MappedCode} */
	let tag_open_code;

	if (original_tag_open.length !== tag_open.length) {
		// Generate a source map for the open tag
		/** @type {DecodedSourceMap['mappings']} */
		const mappings = [
			[
				// start of tag
				[0, 0, 0, 0],
				// end of tag start
				[`<${tag_name}`.length, 0, 0, `<${tag_name}`.length]
			]
		];

		const line = tag_open.split('\n').length - 1;
		const column = tag_open.length - (line === 0 ? 0 : tag_open.lastIndexOf('\n')) - 1;

		while (mappings.length <= line) {
			// end of tag start again, if this is a multi line mapping
			mappings.push([[0, 0, 0, `<${tag_name}`.length]]);
		}

		// end of tag
		mappings[line].push([
			column,
			0,
			original_tag_open.split('\n').length - 1,
			original_tag_open.length - original_tag_open.lastIndexOf('\n') - 1
		]);

		/** @type {DecodedSourceMap} */
		const map = {
			version: 3,
			names: [],
			sources: [file_basename],
			mappings
		};
		sourcemap_add_offset(map, get_location(0), 0);
		tag_open_code = MappedCode.from_processed(tag_open, map);
	} else {
		tag_open_code = build_mapped_code(tag_open, 0);
	}

	const tag_close = `</${tag_name}>`;
	const tag_close_code = build_mapped_code(
		tag_close,
		original_tag_open.length + source.source.length
	);

	// Only look for a sourcemap if the preprocessor could have added one.
	if (processed.code !== source.source) {
		parse_attached_sourcemap(processed, tag_name);
	}
	const content_code =
		!processed.map && processed.code === source.source
			? build_mapped_code(processed.code, original_tag_open.length)
			: processed_content_to_code(processed, get_location(original_tag_open.length), file_basename);

	return tag_open_code.concat(content_code).concat(tag_close_code);
}

/**
 * Find the end of braced expressions without mistaking `>` in an arrow or
 * `}` in a string, comment or regular expression for the end of an attribute.
 * @param {string} source
 */
function create_expression_scanner(source) {
	/** @type {Map<number, number>} */
	const ends = new Map();

	/** @param {number} start */
	return (start) => {
		// Reuse the results for nested braces visited by an earlier speculative scan.
		// Do not cache braces inside strings/comments: a later scan can start there
		// after a literal attribute value has ended.
		const cached = ends.get(start);
		if (cached !== undefined) return cached;

		// Most expressions don't contain nested braces, strings, comments or regexps.
		const simple = /\{[^{}'"`/]*\}/y;
		simple.lastIndex = start;
		if (simple.test(source)) return simple.lastIndex;

		// Skip the opening brace and any Svelte prefix, e.g. `{@attach ` or `{@html `.
		const prefix = /\{\s*(?:[@#:]\w+\s+)?/y;
		prefix.lastIndex = start;
		prefix.exec(source);
		const offset = prefix.lastIndex;
		const openings = [start];
		try {
			const tokens = tokenizer(source.slice(offset), { ecmaVersion: 'latest' });
			for (const { type, start: from, end } of tokens) {
				if (type === tokTypes.braceL || type === tokTypes.dollarBraceL) {
					const opening = offset + from + (type === tokTypes.dollarBraceL ? 1 : 0);
					if (ends.get(opening) === -1) break;
					openings.push(opening);
				}
				if (type === tokTypes.braceR) {
					ends.set(/** @type {number} */ (openings.pop()), offset + end);
					if (openings.length === 0) return offset + end;
				}
			}
		} catch {
			// Preprocessor input may not be valid JavaScript yet. Leave the tag alone.
		}
		// Every unmatched opening brace in this scan has the same failed suffix.
		for (const opening of openings) ends.set(opening, -1);
		return -1;
	};
}

/**
 * Read the attributes and locate the end of the opening tag in one pass.
 * @param {string} source
 * @param {number} start
 * @param {(start: number) => number} expression_end
 */
function read_attributes(source, start, expression_end) {
	/** @type {Record<string, string | boolean>} */
	const attributes = Object.create(null);
	const tokens = [];
	const attribute = /\s+(\{|[^=>'"/\s{]+)(?:\s*(=)\s*)?/y;
	let index = start;

	while (index < source.length) {
		attribute.lastIndex = index;
		const match = attribute.exec(source);
		if (!match) break;

		const offset = index;
		index = attribute.lastIndex;
		let name = match[1];
		/** @type {string | true} */
		let value = true;

		if (name === '{') {
			const from = index - 1;
			index = expression_end(from);
			if (index === -1) return;
			name = source.slice(from, index).replace(/^\{\s*([\w$]+)\s*\}$/, '$1');
		} else if (match[2]) {
			// Both quoted and unquoted values can mix text and expressions. A quote
			// inside an expression belongs to JavaScript, not to the attribute.
			const quote = source[index] === '"' || source[index] === "'" ? source[index++] : null;
			const from = index;
			while (index < source.length) {
				const char = source[index];
				if (quote ? char === quote : /[\s>]/.test(char)) break;
				// In `src=/>` the slash is the value, not a self-closing marker.
				if (!quote && index > from && source.startsWith('/>', index)) break;
				if (char === '{') {
					const end = expression_end(index);
					if (end !== -1) {
						index = end;
						continue;
					}
					// Static attributes on top-level tags may contain literal braces.
					if (!quote) return;
				}
				index++;
			}
			if (!quote && index === from) return;
			value = source.slice(from, index);
			if (quote) index++;
		}

		attributes[name] = value;
		tokens.push({ name, raw: source.slice(offset, index) });
	}

	const end = /\s*(\/?>)/y;
	end.lastIndex = index;
	const match = end.exec(source);
	if (!match) return;
	const self_closing = match[1] === '/>';
	const raw = source.slice(start, end.lastIndex - match[1].length);
	return { attributes, tokens, raw, self_closing, end: end.lastIndex };
}

/**
 * @param {string} key
 * @param {string | boolean} value
 */
function stringify_attribute(key, value) {
	if (value === true) return ` ${key}`;
	if (typeof value === 'string' && value.includes('"')) {
		if (!value.includes("'")) return ` ${key}='${value}'`;
		value = value.replaceAll('"', '&quot;');
	}
	return ` ${key}="${value}"`;
}

/**
 * @param {NonNullable<ReturnType<typeof read_attributes>>} original
 * @param {Record<string, string | boolean>} attributes
 */
function update_tag_attributes(original, attributes) {
	const pending = new Map(Object.entries(attributes));
	let result = '';

	// Preserve shorthand, expressions and repeated directives on nested tags.
	for (const { name, raw } of original.tokens) {
		if (attributes[name] === original.attributes[name]) {
			result += raw;
		} else if (pending.has(name)) {
			result += stringify_attribute(name, attributes[name]);
		}
		pending.delete(name);
	}

	for (const [name, value] of pending) {
		result += stringify_attribute(name, value);
	}
	return result;
}

/**
 * Calculate the updates required to process all instances of the specified tag.
 * @param {'style' | 'script'} tag_name
 * @param {Preprocessor} preprocessor
 * @param {Source} source
 * @returns {Promise<SourceUpdate>}
 */
async function process_tag(tag_name, preprocessor, source) {
	const { filename, source: markup } = source;
	const expression_end = create_expression_scanner(markup);
	/** @type {string[]} */
	const dependencies = [];

	/**
	 * @param {NonNullable<ReturnType<typeof read_attributes>>} original
	 * @param {string} content
	 * @param {number} offset
	 * @param {number} length
	 */
	async function process_single_tag(original, content, offset, length) {
		const processed = await preprocessor({
			content,
			attributes: { ...original.attributes },
			markup,
			filename
		});
		if (!processed) return;
		if (processed.dependencies) dependencies.push(...processed.dependencies);

		const generated = processed.attributes
			? update_tag_attributes(original, processed.attributes)
			: original.raw;
		if (
			!processed.map &&
			processed.code === content &&
			generated.trimEnd() === original.raw.trimEnd()
		) {
			return;
		}
		const replacement = processed_tag_to_code(
			processed,
			tag_name,
			original.raw,
			generated,
			slice_source(content, offset, source)
		);
		return { offset, length, replacement };
	}

	// Consume both kinds of raw text blocks and skip comments, other tags' attributes
	// and template expressions so literal tag text can't hide a subsequent real tag.
	// Don't treat block closers like `{/if}` as expressions starting with a regexp.
	const tags = /<!--[^]*?-->|<(script|style)(?=[\s/>])|<[\w:.-]+(?=\s)|\{(?!\/\w+\s*\})/g;
	const last = markup.lastIndexOf('<' + tag_name);
	const replacements = [];
	let match;
	while (tags.lastIndex <= last && (match = tags.exec(markup))) {
		const name = match[1];
		if (match[0].startsWith('<!--')) continue;
		if (match[0] === '{') {
			const end = expression_end(match.index);
			if (end !== -1) tags.lastIndex = end;
			continue;
		}
		const original = read_attributes(markup, tags.lastIndex, expression_end);
		if (!original) continue;
		tags.lastIndex = original.end;
		if (!name) continue;

		let content = '';
		if (!original.self_closing) {
			const close = name === 'script' ? /<\/script\s*>/g : /<\/style\s*>/g;
			close.lastIndex = original.end;
			const end = close.exec(markup);
			if (!end) continue;
			content = markup.slice(original.end, end.index);
			tags.lastIndex = close.lastIndex;
		}

		if (name === tag_name) {
			replacements.push(
				process_single_tag(original, content, match.index, tags.lastIndex - match.index)
			);
		}
	}
	const updates = await Promise.all(replacements);
	const { string, map } = perform_replacements(
		updates.filter((update) => update !== undefined),
		source
	);
	return { string, map, dependencies };
}

/**
 * @param {MarkupPreprocessor} process
 * @param {Source} source
 */
async function process_markup(process, source) {
	const processed = await process({
		content: source.source,
		filename: source.filename
	});
	if (processed) {
		return {
			string: processed.code,
			map: processed.map
				? // TODO: can we use decode_sourcemap?
					typeof processed.map === 'string'
					? JSON.parse(processed.map)
					: processed.map
				: undefined,
			dependencies: processed.dependencies
		};
	} else {
		return {};
	}
}

/**
 * The preprocess function provides convenient hooks for arbitrarily transforming component source code.
 * For example, it can be used to convert a `<style lang="sass">` block into vanilla CSS.
 *
 * @param {string} source
 * @param {PreprocessorGroup | PreprocessorGroup[]} preprocessor
 * @param {{ filename?: string }} [options]
 * @returns {Promise<Processed>}
 */
export default async function preprocess(source, preprocessor, options) {
	/**
	 * @type {string | undefined}
	 */
	const filename = (options && options.filename) || /** @type {any} */ (preprocessor).filename; // legacy
	const preprocessors = preprocessor
		? Array.isArray(preprocessor)
			? preprocessor
			: [preprocessor]
		: [];
	const result = new PreprocessResult(source, filename);

	// TODO keep track: what preprocessor generated what sourcemap?
	// to make debugging easier = detect low-resolution sourcemaps in fn combine_mappings
	for (const preprocessor of preprocessors) {
		if (preprocessor.markup) {
			// @ts-expect-error TODO there might be a bug in hiding here
			result.update_source(await process_markup(preprocessor.markup, result));
		}
		if (preprocessor.script) {
			// @ts-expect-error TODO there might be a bug in hiding here
			result.update_source(await process_tag('script', preprocessor.script, result));
		}
		if (preprocessor.style) {
			// @ts-expect-error TODO there might be a bug in hiding here
			result.update_source(await process_tag('style', preprocessor.style, result));
		}
	}

	return result.to_processed();
}
