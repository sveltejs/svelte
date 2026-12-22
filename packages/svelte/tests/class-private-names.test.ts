import { assert, describe, it, vi } from 'vitest';
import { compile, compileModule } from 'svelte/compiler';

// Keep the input small enough that a regression fails without exhausting the test worker.
const count = 256;
const source = `class Outer {
	method() {
		${'new class { value = $state(0); };'.repeat(count)}
	}
}`;

describe('private backing names', () => {
	for (const module of [false, true]) {
		it(`bounds analysis-only collision checks in ${module ? 'modules' : 'components'}`, () => {
			let checks = 0;
			const set_has = Set.prototype.has;
			const map_has = Map.prototype.has;
			const record = (key: unknown) => {
				if (typeof key === 'string' && /^_*value(?:_\d+)?$/.test(key)) checks++;
			};
			const set_spy = vi.spyOn(Set.prototype, 'has').mockImplementation(function (
				this: Set<unknown>,
				key
			) {
				record(key);
				return set_has.call(this, key);
			});
			const map_spy = vi.spyOn(Map.prototype, 'has').mockImplementation(function (
				this: Map<unknown, unknown>,
				key
			) {
				record(key);
				return map_has.call(this, key);
			});

			// Repeated declarations must reserve names without resetting cached suffixes.
			const reserved = source.replaceAll('value =', '#value; #value_1; value =');
			try {
				if (module) compileModule(reserved, { generate: false });
				else compile(`<script>${reserved}</script>`, { generate: false });
			} finally {
				set_spy.mockRestore();
				map_spy.mockRestore();
			}

			// Count probes instead of wall-clock time to avoid a timing-sensitive regression test.
			assert.isAtMost(checks, count * 10);
		});

		it(`bounds generated name growth in ${module ? 'modules' : 'components'}`, () => {
			const { js } = module
				? compileModule(source, { generate: 'client' })
				: compile(`<script>${source}</script>`, { generate: 'client' });
			const names = [...js.code.matchAll(/#([\w$]+)\s*=/g)].map((match) => match[1]);

			assert.equal(names.length, count);
			assert.equal(new Set(names).size, count);
			assert.isAtMost(Math.max(...names.map((name) => name.length)), `value_${count}`.length);
		});
	}
});
