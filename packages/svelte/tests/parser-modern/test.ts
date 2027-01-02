import * as fs from 'node:fs';
import { assert, it, vi } from 'vitest';
import { parse, print } from 'svelte/compiler';
import { try_load_json } from '../helpers.js';
import { suite, type BaseTest } from '../suite.js';
import { walk } from 'zimmerframe';
import type { AST, CompileError } from 'svelte/compiler';

interface ParserTest extends BaseTest {}

const { test, run } = suite<ParserTest>(async (config, cwd) => {
	const loose = cwd.split('/').pop()!.startsWith('loose-');

	const input = fs
		.readFileSync(`${cwd}/input.svelte`, 'utf-8')
		.replace(/\s+$/, '')
		.replace(/\r/g, '');

	const actual = JSON.parse(
		JSON.stringify(
			parse(input, {
				modern: true,
				loose: cwd.split('/').pop()!.startsWith('loose-')
			})
		)
	);

	// run `UPDATE_SNAPSHOTS=true pnpm test parser` to update parser tests
	if (process.env.UPDATE_SNAPSHOTS) {
		fs.writeFileSync(`${cwd}/output.json`, JSON.stringify(actual, null, '\t') + '\n');
	} else {
		fs.writeFileSync(`${cwd}/_actual.json`, JSON.stringify(actual, null, '\t'));

		const expected = try_load_json(`${cwd}/output.json`);

		if (!expected.comments) {
			delete actual.comments;
		}

		assert.deepEqual(actual, expected);
	}

	if (!loose) {
		const printed = print(actual);
		const reparsed = JSON.parse(
			JSON.stringify(
				parse(printed.code, {
					modern: true,
					loose
				})
			)
		);

		fs.writeFileSync(`${cwd}/_actual.svelte`, printed.code);

		if (!actual.comments) {
			delete reparsed.comments;
		}

		assert.deepEqual(clean(actual), clean(reparsed));
	}
});

function clean(ast: AST.SvelteNode) {
	return walk(ast, null, {
		_(node, context) {
			// @ts-ignore
			delete node.start;
			// @ts-ignore
			delete node.end;
			// @ts-ignore
			delete node.loc;
			// @ts-ignore
			delete node.name_loc;
			// @ts-ignore
			delete node.leadingComments;
			// @ts-ignore
			delete node.trailingComments;

			context.next();
		},
		StyleSheet(node, context) {
			return {
				type: node.type,
				attributes: node.attributes.map((attribute) => context.visit(attribute)),
				children: node.children.map((child) => context.visit(child)),
				content: {}
			} as AST.SvelteNode;
		},
		Fragment(node, context) {
			const nodes: AST.SvelteNode[] = [];

			for (let i = 0; i < node.nodes.length; i += 1) {
				let child = node.nodes[i];

				if (child.type === 'Text') {
					child = {
						...child,
						// trim multiple whitespace to single space
						data: child.data.replace(/[^\S]+/g, ' '),
						raw: child.raw.replace(/[^\S]+/g, ' ')
					};

					if (i === 0) {
						child.data = child.data.trimStart();
						child.raw = child.raw.trimStart();
					}

					if (i === node.nodes.length - 1) {
						child.data = child.data.trimEnd();
						child.raw = child.raw.trimEnd();
					}

					if (child.data === '') continue;
				}

				nodes.push(context.visit(child));
			}

			return { ...node, nodes } as AST.Fragment;
		}
	});
}

export { test };

await run(__dirname);

it.each([
	'<div>{#if a}</div>',
	'{#if show}<p>Hi</div>{/if}',
	'<div>{#if show}<section>Hi</div>{/if}</div>',
	'<div>{#if show}<section>Hi</div>{:else}Bye{/if}</div>',
	'<script>const start = "<!--";</script>{#if show}<p>Hi</div>{/if}',
	'{#if show}<p>Hi</div>{"{#if condition}"}{/if}',
	'{#if show}{:else if other}</div>{#if nested}Hi{/if}{/if}',
	'{#if show}<input checked={/abc/.test(text)}></div><!-- {#if x} -->{/if}',
	'{#each items as item}<p>{item}</div>{:else}empty{/each}',
	'<div>{#if a}</div>{#if b}ok{/if}',
	'</div>',
	'<div>',
	'{#if a}',
	'{foo.}{bar.}',
	'<div><Comp <div></div></div>',
	'<div><section><span <div></div><span <div></div>',
	'<p><div <p></p>',
	'<span><div><b <span></span><b <span></span>',
	'<span><div><b <span></span></div>',
	'<div><span><div><b <span></span></div>{foo.}',
	'<p><A><p><b <A></A><hr><b <p></p>',
	'<p><A><b <A></A><hr></p>',
	'<div><template shadowrootmode="open"><div><b <template></template><slot></div>',
	'<svelte:head><span><b <span></span><title>',
	'<svelte:head>{#if a}<span><b <span></span><title>{/if}',
	'{#if a}{:else if b}<span><b <span></span></span>{/if}',
	'<Comp><div><b <Comp></Comp></Comp>',
	'<Comp><div><b <span></span></Comp>',
	'<div title="unfinished',
	'<input value={foo />}',
	'<input value="{foo />}">',
	'<div><span <div></div>\n<script>/* comment */ let a = ;</script>',
	'<div><span <div></div>\n<style>.foo { color: red;</style>',
	'<div><span <div></div><style></style><style></style>',
	'<input bind:value="\n',
	'<input bind:value={x}a',
	'{const x = }',
	'<div {} />',
	'<div class:foo-bar />',
	'<div style:background-color />',
	'<div class:default />',
	'{#if a}<span>{/if}',
	'{#snippet foo}{/snippet}'
])('reports the first syntax error while recovering from %s', (source) => {
	const onRecoverableError = vi.fn();
	const error = assert.throws(() =>
		parse(source, { onRecoverableError })
	) as unknown as CompileError;
	assert.equal(onRecoverableError.mock.calls.length, 0);

	const ast = parse(source, { modern: true, loose: true, onRecoverableError });
	assert.deepEqual(ast, parse(source, { modern: true, loose: true }));
	assert.equal(onRecoverableError.mock.calls.length, 1);
	const [reported] = onRecoverableError.mock.calls[0];
	assert.equal(reported.code, error.code);
	assert.equal(reported.message, error.message);
	assert.deepEqual(reported.position, error.position);
});

it('does not report implicit closing tags or fatal errors as recoveries', () => {
	const onRecoverableError = vi.fn();
	const options = { loose: true, onRecoverableError };
	parse('<div><p></div>', options);
	parse('<span><div <span></span>', options);
	parse('<div><div><span <div></div></div>', options);
	parse('{#if a}<div><span <div></div>{/if}', options);
	parse('<div><div><section><span <div></div><span <div></div>', options);
	assert.throws(() => parse('<div>{/if}', options));
	assert.throws(() => parse('<div a a/>', options));
	assert.throws(
		() => parse('<div>{#if a}</div><svelte:head/><div a a/>', options),
		/attribute_duplicate/
	);
	assert.throws(() => parse('{#each foo bar}{/each}', options));
	assert.equal(onRecoverableError.mock.calls.length, 0);
});

it.each([
	'<section><span><div><b <span></span><b <section></section>',
	'<span><div><b <span></span><div></div>',
	'<Comp><span><div><b <span></span></Comp>',
	'<section><div><span><div><b <span></span></div></section>',
	'<p><span><b <span></span><hr>',
	'<div><span><b <div><i <span></span></div>',
	'{#if a}<span><b <span></span>{/if}',
	'<div><Comp><b <Comp></Comp></div>'
])('does not report implicitly closed ancestors after backtracking: %s', (source) => {
	const onRecoverableError = vi.fn();
	parse(source);
	const ast = parse(source, { modern: true, loose: true, onRecoverableError });
	assert.deepEqual(ast, parse(source, { modern: true, loose: true }));
	assert.equal(onRecoverableError.mock.calls.length, 0);
});

it('reports repeated backtracking beneath deep regular-element nesting', () => {
	const source = '<span>' + '<div>'.repeat(100) + '<b <span></span>'.repeat(1000);
	const onRecoverableError = vi.fn();
	const error = assert.throws(() => parse(source)) as unknown as CompileError;
	const ast = parse(source, { modern: true, loose: true, onRecoverableError });
	assert.deepEqual(ast, parse(source, { modern: true, loose: true }));
	assert.equal(onRecoverableError.mock.calls.length, 1);
	const [reported] = onRecoverableError.mock.calls[0];
	assert.equal(reported.code, error.code);
	assert.deepEqual(reported.position, error.position);
});

it.each(['', 'unfinished', 'a {b} c', 'btn ', 'a {b} '])(
	'preserves unfinished attribute content: %s',
	(value) => {
		const source = `<div title="${value}`;
		const ast = parse(source, { modern: true, loose: true });
		const element = ast.fragment.nodes[0] as AST.RegularElement;
		assert.equal(element.attributes[0].end, source.length);
		assert.equal(element.end, source.length);
		assert.equal(print(ast).code, `<div title="${value}"></div>`);
	}
);

it('preserves backtracking when a nested opening tag is missing its delimiter', () => {
	const onRecoverableError = vi.fn();
	const ast = parse('<div><span <div></div><p>Text</p></div>', {
		modern: true,
		loose: true,
		onRecoverableError
	});
	assert.equal(print(ast).code, '<div><span></span><div></div><p>Text</p></div>');
	assert.deepEqual(onRecoverableError.mock.calls[0][0].position, [33, 33]);
});

it.each([
	['{#if a}{:else if b}</div>', 'IfBlock'],
	['{#each items as item}{#if a}{:else if b}{/each}', 'EachBlock']
])('keeps markup after an unmatched closing tag in %s', (source, type) => {
	const ast = parse(`${source}<p>Hello</p>`, { modern: true, loose: true });
	assert.deepEqual(
		ast.fragment.nodes.map((node) => node.type),
		[type, 'RegularElement']
	);
});

it('keeps siblings and a top-level script after closing across an unclosed block', () => {
	const ast = parse('<main><div>{#if a}</div></main><p>Hi</p><script>let x;</script>', {
		modern: true,
		loose: true
	});
	assert.deepEqual(
		ast.fragment.nodes.map((node) => node.type),
		['RegularElement', 'RegularElement']
	);
	assert.equal(ast.instance?.content.body[0].type, 'VariableDeclaration');
});

it('keeps siblings of an unclosed block inside the enclosing each', () => {
	const ast = parse('{#each items as item}<div>{#if a}</div><p>Hello</p>{/each}', {
		modern: true,
		loose: true
	});
	const each = ast.fragment.nodes[0] as AST.EachBlock;
	assert.deepEqual(
		each.body.nodes.map((node) => node.type),
		['RegularElement', 'RegularElement']
	);
});

it('recovers an outer await continuation across an unclosed block', () => {
	const ast = parse('{#await promise}<div>{#if a}</div>{:then result}{result}{/await}', {
		modern: true,
		loose: true
	});
	const block = ast.fragment.nodes[0] as AST.AwaitBlock;
	assert.equal(block.then?.nodes[0].type, 'ExpressionTag');
});

it('parses a script after an unclosed block before attaching later comments', () => {
	const ast = parse('<div>{#if a}</div><script>/* one */ let x;</script>{ /* two */ x}', {
		modern: true,
		loose: true
	});
	assert.deepEqual(
		ast.comments.map((comment) => comment.value),
		[' one ', ' two ']
	);
});

it('preserves an outer fallback when an inner block has no closing marker', () => {
	const ast = parse('{#each items as item}<Card>{#if ok}</Card>{:else}empty{/each}', {
		modern: true,
		loose: true
	});
	const each = ast.fragment.nodes[0] as AST.EachBlock;
	assert.equal(each.fallback?.nodes[0].type, 'Text');
});

it('keeps only the balanced block open across mismatched tags', () => {
	const ast = parse('<div>{#if a}</div><svelte:head/>{#if b}<span>Bye</div>{/if}', {
		modern: true,
		loose: true
	});
	assert.deepEqual(
		ast.fragment.nodes.map((node) => node.type),
		['RegularElement', 'SvelteHead', 'IfBlock']
	);
});

it('does not mistake a later block for a continuation of an unclosed block', () => {
	const ast = parse('{#if a}{:else if b}</div><svelte:head></svelte:head>{#if c}{/if}', {
		modern: true,
		loose: true
	});
	assert.deepEqual(
		ast.fragment.nodes.map((node) => node.type),
		['IfBlock', 'SvelteHead', 'IfBlock']
	);
});

it('preserves snippet type parameter comments before and after printing', () => {
	const source = `<script lang="ts"></script>
{#snippet row<T /* item type */>(x: T)}{x}{/snippet}`;
	const ast = parse(source, { modern: true });
	const expected = [
		{
			type: 'Block',
			value: ' item type ',
			start: 44,
			end: 59,
			loc: { start: { line: 2, column: 16 }, end: { line: 2, column: 31 } }
		}
	];

	assert.deepEqual(structuredClone(ast.comments), expected);
	assert.deepEqual(structuredClone(parse(source)._comments), expected);
	print(ast);
	assert.deepEqual(structuredClone(ast.comments), expected);
});

it('Strips BOM from the input', () => {
	const input = '\uFEFF<div></div>';
	const actual = parse(input, { modern: true });
	assert.deepEqual(JSON.parse(JSON.stringify(actual.fragment)), {
		type: 'Fragment',
		nodes: [
			{
				attributes: [],
				end: 11,
				fragment: {
					nodes: [],
					type: 'Fragment'
				},
				name_loc: {
					end: {
						character: 4,
						column: 4,
						line: 1
					},
					start: {
						character: 1,
						column: 1,
						line: 1
					}
				},
				name: 'div',
				start: 0,
				type: 'RegularElement'
			}
		]
	});
});

// All two-code-point names from https://html.spec.whatwg.org/entities.json
it.each<[string, string]>([
	['NotEqualTilde;', '\u2242\u0338'],
	['NotGreaterFullEqual;', '\u2267\u0338'],
	['NotGreaterGreater;', '\u226b\u0338'],
	['NotGreaterSlantEqual;', '\u2a7e\u0338'],
	['NotHumpDownHump;', '\u224e\u0338'],
	['NotHumpEqual;', '\u224f\u0338'],
	['NotLeftTriangleBar;', '\u29cf\u0338'],
	['NotLessLess;', '\u226a\u0338'],
	['NotLessSlantEqual;', '\u2a7d\u0338'],
	['NotNestedGreaterGreater;', '\u2aa2\u0338'],
	['NotNestedLessLess;', '\u2aa1\u0338'],
	['NotPrecedesEqual;', '\u2aaf\u0338'],
	['NotRightTriangleBar;', '\u29d0\u0338'],
	['NotSquareSubset;', '\u228f\u0338'],
	['NotSquareSuperset;', '\u2290\u0338'],
	['NotSubset;', '\u2282\u20d2'],
	['NotSucceedsEqual;', '\u2ab0\u0338'],
	['NotSucceedsTilde;', '\u227f\u0338'],
	['NotSuperset;', '\u2283\u20d2'],
	['ThickSpace;', '\u205f\u200a'],
	['acE;', '\u223e\u0333'],
	['bne;', '\u003d\u20e5'],
	['bnequiv;', '\u2261\u20e5'],
	['caps;', '\u2229\ufe00'],
	['cups;', '\u222a\ufe00'],
	['fjlig;', '\u0066\u006a'],
	['gesl;', '\u22db\ufe00'],
	['gvertneqq;', '\u2269\ufe00'],
	['gvnE;', '\u2269\ufe00'],
	['lates;', '\u2aad\ufe00'],
	['lesg;', '\u22da\ufe00'],
	['lvertneqq;', '\u2268\ufe00'],
	['lvnE;', '\u2268\ufe00'],
	['nGg;', '\u22d9\u0338'],
	['nGt;', '\u226b\u20d2'],
	['nGtv;', '\u226b\u0338'],
	['nLl;', '\u22d8\u0338'],
	['nLt;', '\u226a\u20d2'],
	['nLtv;', '\u226a\u0338'],
	['nang;', '\u2220\u20d2'],
	['napE;', '\u2a70\u0338'],
	['napid;', '\u224b\u0338'],
	['nbump;', '\u224e\u0338'],
	['nbumpe;', '\u224f\u0338'],
	['ncongdot;', '\u2a6d\u0338'],
	['nedot;', '\u2250\u0338'],
	['nesim;', '\u2242\u0338'],
	['ngE;', '\u2267\u0338'],
	['ngeqq;', '\u2267\u0338'],
	['ngeqslant;', '\u2a7e\u0338'],
	['nges;', '\u2a7e\u0338'],
	['nlE;', '\u2266\u0338'],
	['nleqq;', '\u2266\u0338'],
	['nleqslant;', '\u2a7d\u0338'],
	['nles;', '\u2a7d\u0338'],
	['notinE;', '\u22f9\u0338'],
	['notindot;', '\u22f5\u0338'],
	['nparsl;', '\u2afd\u20e5'],
	['npart;', '\u2202\u0338'],
	['npre;', '\u2aaf\u0338'],
	['npreceq;', '\u2aaf\u0338'],
	['nrarrc;', '\u2933\u0338'],
	['nrarrw;', '\u219d\u0338'],
	['nsce;', '\u2ab0\u0338'],
	['nsubE;', '\u2ac5\u0338'],
	['nsubset;', '\u2282\u20d2'],
	['nsubseteqq;', '\u2ac5\u0338'],
	['nsucceq;', '\u2ab0\u0338'],
	['nsupE;', '\u2ac6\u0338'],
	['nsupset;', '\u2283\u20d2'],
	['nsupseteqq;', '\u2ac6\u0338'],
	['nvap;', '\u224d\u20d2'],
	['nvge;', '\u2265\u20d2'],
	['nvgt;', '\u003e\u20d2'],
	['nvle;', '\u2264\u20d2'],
	['nvlt;', '\u003c\u20d2'],
	['nvltrie;', '\u22b4\u20d2'],
	['nvrtrie;', '\u22b5\u20d2'],
	['nvsim;', '\u223c\u20d2'],
	['race;', '\u223d\u0331'],
	['smtes;', '\u2aac\ufe00'],
	['sqcaps;', '\u2293\ufe00'],
	['sqcups;', '\u2294\ufe00'],
	['varsubsetneq;', '\u228a\ufe00'],
	['varsubsetneqq;', '\u2acb\ufe00'],
	['varsupsetneq;', '\u228b\ufe00'],
	['varsupsetneqq;', '\u2acc\ufe00'],
	['vnsub;', '\u2282\u20d2'],
	['vnsup;', '\u2283\u20d2'],
	['vsubnE;', '\u2acb\ufe00'],
	['vsubne;', '\u228a\ufe00'],
	['vsupnE;', '\u2acc\ufe00'],
	['vsupne;', '\u228b\ufe00']
])('Decodes both code points of &%s', (name, expected) => {
	const raw = `&${name}`;
	const ast = parse(`<p title="${raw}" data-unquoted=${raw}>${raw}</p>`, { modern: true });
	const p = ast.fragment.nodes[0] as AST.RegularElement;

	assert.equal((p.fragment.nodes[0] as AST.Text).data, expected);
	for (const attribute of p.attributes as AST.Attribute[]) {
		assert.ok(Array.isArray(attribute.value));
		assert.equal((attribute.value[0] as AST.Text).data, expected);
	}
});

it.each([' ', '\t'])('does not repeatedly scan trailing %j gaps in nested expressions', (space) => {
	for (const newline of ['\n', '\r', '\u2028', '\u2029', '']) {
		const depth = 64;
		const prefix = '{' + '('.repeat(depth) + '0' + ')'.repeat(depth);
		const source = prefix + space.repeat(4096) + newline + '/* trailing */}';
		const gap_index = prefix.length + 2048;
		const char_code_at = String.prototype.charCodeAt;
		const slice = String.prototype.slice;
		let reads = 0;
		const char_spy = vi.spyOn(String.prototype, 'charCodeAt').mockImplementation(function (
			this: string,
			index
		) {
			if (this === source && index === gap_index) reads += 1;
			return char_code_at.call(this, index);
		});
		// Also count gaps sliced out for a regexp check, rather than scanned in place.
		const slice_spy = vi.spyOn(String.prototype, 'slice').mockImplementation(function (
			this: string,
			start = 0,
			end
		) {
			if (this === source && start <= gap_index && end !== undefined && end > gap_index) {
				reads += 1;
			}
			return slice.call(this, start, end);
		});

		let ast: AST.Root;
		try {
			ast = parse(source, { modern: true });
		} finally {
			char_spy.mockRestore();
			slice_spy.mockRestore();
		}

		const tag = ast.fragment.nodes[0] as AST.ExpressionTag;
		assert.equal(tag.expression.type, 'Literal');
		assert.deepEqual(
			tag.expression.trailingComments?.map((comment) => comment.value),
			[' trailing ']
		);
		// Parsing and comment attachment may each read the gap, but not once per parenthesis.
		assert.isBelow(reads, 8);
	}
});
