import { parse } from 'acorn';
import type { AST } from 'svelte/compiler';
import { assert, test } from 'vitest';
import { walk } from 'zimmerframe';
import type { AnalysisState } from '../types.js';
import { ClassBody } from './ClassBody.js';

test('sibling classes do not rescan the enclosing class', () => {
	function count_reads(siblings: number) {
		const blocks = 'static {}\n'.repeat(64);
		const classes = 'class {},'.repeat(siblings);
		const ast = parse(`class Outer { ${blocks} make() { return [${classes}]; } }`, {
			ecmaVersion: 'latest'
		});
		const outer = ast.body[0];
		assert(outer.type === 'ClassDeclaration');

		// Count passes over the outer members, independent of machine speed.
		const members = outer.body.body;
		const first = members[0];
		let reads = 0;
		Object.defineProperty(members, 0, {
			get() {
				reads++;
				return first;
			}
		});

		const state = { analysis: { runes: true, classes: new Map() } } as AnalysisState;
		walk(ast as AST.SvelteNode, state, { ClassBody });
		assert.equal(state.analysis.classes.size, siblings + 1);
		return reads;
	}

	assert.equal(count_reads(64), count_reads(0));
});
