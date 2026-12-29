import { assert, test, vi } from 'vitest';
import { migrate } from 'svelte/compiler';
import { Scope, ScopeRoot } from '../phases/scope.js';
import { create_scope_checker } from './scope.js';

function scope(parent: Scope | null, ...names: string[]) {
	const result = new Scope(parent?.root ?? new ScopeRoot(), parent, false);
	for (const name of names) {
		result.declare({ type: 'Identifier', name }, 'normal', 'let');
	}
	return result;
}

test('scope checks preserve self, descendant and sibling shadowing semantics', () => {
	const root = scope(null, 'outside');
	const block = scope(root, 'item', 'index');
	const intermediate = scope(block, 'not_in_template_map');
	const nested = scope(intermediate, 'items', 'index');
	const sibling = scope(root, 'sibling');
	// Deliberately unordered and duplicated, with a missing intermediate scope.
	const scopes = new Map([
		[0, nested],
		[1, sibling],
		[2, root],
		[3, block],
		[4, block]
	]);
	const check = create_scope_checker(scopes);

	// Compare every query with the old exhaustive scan.
	for (const current of new Set(scopes.values())) {
		for (const name of [
			'outside',
			'item',
			'index',
			'items',
			'sibling',
			'missing',
			'not_in_template_map'
		]) {
			for (const include_self of [false, true]) {
				const expected = [...scopes.values()].some((candidate) => {
					if (!candidate.declarations.has(name)) return false;
					if (candidate === current) return include_self;
					for (let parent = candidate.parent; parent; parent = parent.parent) {
						if (parent === current) return true;
					}
					return false;
				});
				assert.equal(check(name, current, include_self), expected);
			}
		}
	}
});

test('many sibling queries do not rescan the template scopes or declarations', () => {
	const root = scope(null);
	const scopes = new Map<number, Scope>();
	let declaration_scans = 0;
	for (let i = 0; i < 2000; i++) {
		const block = scope(root, 'item', 'index');
		const keys = block.declarations.keys.bind(block.declarations);
		vi.spyOn(block.declarations, 'keys').mockImplementation(() => {
			declaration_scans++;
			return keys();
		});
		scopes.set(i, block);
	}
	const values = vi.spyOn(scopes, 'values');
	const blocks = [...scopes.values()];
	values.mockClear();
	const check = create_scope_checker(scopes);
	for (const block of blocks) {
		assert.equal(check('items', block, true), false);
		assert.equal(check('index', block, false), false);
		assert.equal(check('item', block, true), true);
	}
	assert.equal(values.mock.calls.length, 1);
	assert.equal(declaration_scans, scopes.size);
});

test('indexes are local to each migration', () => {
	const block = scope(null, 'items');
	assert.equal(create_scope_checker(new Map([[0, block]]))('items', block, true), true);
	const other = scope(null);
	assert.equal(create_scope_checker(new Map([[0, other]]))('items', other, true), false);
	create_scope_checker(new Map());
});

test('migrating flat sibling each blocks enumerates scopes only linearly', () => {
	const count = 200;
	const original = Map.prototype.values;
	let visited = 0;
	const spy = vi.spyOn(Map.prototype, 'values').mockImplementation(function* (
		this: Map<unknown, unknown>
	) {
		for (const value of original.call(this)) {
			if (value instanceof Scope) visited++;
			yield value;
		}
	});
	try {
		const { code } = migrate(
			'<script>let items = [];</script>\n' +
				'{#each items as item, index}<input bind:value={item} />{/each}\n'.repeat(count)
		);
		assert.equal((code.match(/bind:value=\{items\[index\]\}/g) ?? []).length, count);
		// Allow other linear passes during analysis, but not one global pass per block.
		assert.isBelow(visited, count * 10);
	} finally {
		spy.mockRestore();
	}
});
