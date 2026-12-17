/** @import { Pattern } from 'estree' */
/** @import { Parser } from '../index.js' */
import { parse_pattern_at, parse_type_annotation_at } from '../acorn.js';
import * as e from '../../../errors.js';

/**
 * @param {Parser} parser
 * @returns {Pattern}
 */
export default function read_pattern(parser) {
	const id = parser.read_identifier();

	if (id.name !== '') {
		const annotation = read_type_annotation(parser);

		return {
			...id,
			typeAnnotation: annotation
		};
	}

	if (!parser.match('{') && !parser.match('[')) {
		e.expected_pattern(parser.index);
	}

	/** @type {any} */
	const pattern = parse_pattern_at(parser, parser.index);
	parser.index = pattern.end;

	pattern.typeAnnotation = read_type_annotation(parser);
	if (pattern.typeAnnotation) {
		pattern.end = pattern.typeAnnotation.end;
	}

	return pattern;
}

/**
 * @param {Parser} parser
 * @returns {any}
 */
function read_type_annotation(parser) {
	const start = parser.index;
	parser.allow_whitespace();

	if (!parser.ts || !parser.match(':')) {
		parser.index = start;
		return undefined;
	}

	const { end, typeAnnotation } = parse_type_annotation_at(parser, parser.index);
	parser.index = end;

	return { type: 'TSTypeAnnotation', start, end, typeAnnotation };
}
