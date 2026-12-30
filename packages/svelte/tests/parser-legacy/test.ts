import * as fs from 'node:fs';
import { assert, expectTypeOf, it } from 'vitest';
import { compile, parse, type AST, type ParseOptions } from 'svelte/compiler';
import { try_load_json } from '../helpers.js';
import { suite, type BaseTest } from '../suite.js';

interface ParserTest extends BaseTest {}

const { test, run } = suite<ParserTest>(async (config, cwd) => {
	const input = fs
		.readFileSync(`${cwd}/input.svelte`, 'utf-8')
		.replace(/\s+$/, '')
		.replace(/\r/g, '');

	const actual = JSON.parse(
		JSON.stringify(parse(input, { loose: cwd.split('/').pop()!.startsWith('loose-') }))
	);

	// run `UPDATE_SNAPSHOTS=true pnpm test parser` to update parser tests
	if (process.env.UPDATE_SNAPSHOTS) {
		fs.writeFileSync(`${cwd}/output.json`, JSON.stringify(actual, null, '\t') + '\n');
	} else {
		fs.writeFileSync(`${cwd}/_actual.json`, JSON.stringify(actual, null, '\t'));

		const expected = try_load_json(`${cwd}/output.json`);
		assert.deepEqual(actual, expected);
	}
});

export { test };

await run(__dirname);

it('preserves the AST shapes for omitted and explicit options', () => {
	const source = '<p>Hello</p>';
	const implicit = parse(source);
	const legacy = parse(source, { modern: false, filename: 'App.svelte' });
	const options = { modern: true, loose: true } satisfies ParseOptions;
	const modern = parse(source, options);

	expectTypeOf(implicit).toEqualTypeOf<Record<string, any>>();
	expectTypeOf(legacy).toEqualTypeOf<Record<string, any>>();
	expectTypeOf(modern).toEqualTypeOf<AST.Root>();

	const parse_template = parse.bind(null, source);
	assert.deepEqual(parse_template(options), modern);
	assert.deepEqual(implicit, legacy);
	assert.deepEqual(compile(source, {}).ast, legacy);
	assert.deepEqual(compile(source, { modernAst: false }).ast, legacy);
	assert.deepEqual(compile(source, { modernAst: true }).ast, modern);
});
