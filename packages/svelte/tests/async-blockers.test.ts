import { assert, describe, it, vi } from 'vitest';
import { compile } from 'svelte/compiler';

// Count retained adjacency entries rather than relying on GC timing or a
// machine-dependent heap limit. Include both binding and shared graph nodes.
function dependency_edges(source: string) {
	const lists = new Set<unknown[] | Set<unknown>>();
	const set = Map.prototype.set;
	const spy = vi.spyOn(Map.prototype, 'set').mockImplementation(function (
		this: Map<unknown, unknown>,
		key,
		value
	) {
		if (
			key !== null &&
			typeof key === 'object' &&
			'blocker' in key &&
			(Array.isArray(value) || value instanceof Set)
		) {
			lists.add(value);
		}
		return set.call(this, key, value);
	});

	try {
		compile(source, { experimental: { async: true } });
	} finally {
		spy.mockRestore();
	}

	let edges = 0;
	for (const list of lists) edges += Array.isArray(list) ? list.length : list.size;
	return edges;
}

describe('async blocker dependency storage', () => {
	for (const blocked of [false, true]) {
		for (const arrow of [false, true]) {
			it(`scales with direct references (${blocked ? 'blocked' : 'unblocked'}, ${arrow ? 'arrows' : 'declarations'})`, () => {
				function source(n: number) {
					const constants = Array.from({ length: n }, (_, i) => `const c${i} = ${i};`).join('\n');
					const references = Array.from({ length: n }, (_, i) => `c${i}`).join(', ');
					const wrappers = Array.from({ length: n }, (_, i) =>
						arrow ? `const f${i} = () => helper();` : `function f${i}() { helper(); }`
					).join('\n');
					return `<script>
						${blocked ? 'await Promise.resolve();' : ''}
						${constants}
						function helper() { return [${references}]; }
						${wrappers}
						${blocked ? '' : 'await Promise.resolve();'}
					</script>`;
				}

				const small = dependency_edges(source(100));
				const large = dependency_edges(source(200));
				assert.isAbove(small, 0);
				assert.isBelow(large, small * 2.1);
				assert.isBelow(large, 200 * 20);
			});
		}
	}

	it('shares dependencies between destructured derived bindings', () => {
		function source(n: number) {
			const constants = Array.from({ length: n }, (_, i) => `const c${i} = ${i};`).join('\n');
			const references = Array.from({ length: n }, (_, i) => `c${i}`).join(', ');
			const bindings = Array.from({ length: n }, (_, i) => `d${i}`).join(', ');
			return `<script>
				${constants}
				let [${bindings}] = $derived([${references}]);
				await Promise.resolve();
			</script>`;
		}

		const small = dependency_edges(source(100));
		const large = dependency_edges(source(200));
		assert.isAbove(small, 0);
		assert.isBelow(large, small * 2.1);
		assert.isBelow(large, 200 * 20);
	});
});
