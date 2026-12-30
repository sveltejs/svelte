import { derived } from '../internal/client/reactivity/deriveds.js';
import { render_effect, effect_root } from '../internal/client/reactivity/effects.js';
import { get } from '../internal/client/runtime.js';
import { push, pop } from '../internal/client/context.js';
import { disable_async_mode_flag, enable_async_mode_flag } from '../internal/flags/index.js';
import { flushSync, untrack } from '../index-client.js';
import { SvelteSet } from './set.js';
import { assert, test } from 'vitest';

test('set.values()', () => {
	const set = new SvelteSet([1, 2, 3, 4, 5]);

	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(set.size);
		});

		render_effect(() => {
			log.push(set.has(3));
		});

		render_effect(() => {
			log.push(Array.from(set));
		});
	});

	flushSync(() => {
		set.delete(3);
	});

	flushSync(() => {
		set.clear();
	});

	assert.deepEqual(log, [5, true, [1, 2, 3, 4, 5], 4, false, [1, 2, 4, 5], 0, false, []]);

	cleanup();
});

test('set.has(...)', () => {
	const set = new SvelteSet([1, 2, 3]);

	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push('has 1', set.has(1));
		});

		render_effect(() => {
			log.push('has 2', set.has(2));
		});

		render_effect(() => {
			log.push('has 3', set.has(3));
		});
	});

	flushSync(() => {
		set.delete(2);
	});

	flushSync(() => {
		set.add(2);
	});

	assert.deepEqual(log, [
		'has 1',
		true,
		'has 2',
		true,
		'has 3',
		true,
		'has 2',
		false,
		'has 2',
		true
	]);

	cleanup();
});

test('set.delete(...)', () => {
	const set = new SvelteSet([1, 2, 3]);

	assert.equal(set.delete(3), true);
	assert.equal(set.delete(3), false);

	assert.deepEqual(Array.from(set.values()), [1, 2]);
});

test('set.forEach()', () => {
	const set = new SvelteSet([1, 2, 3, 4, 5]);

	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			set.forEach((v) => log.push(v));
		});
	});

	flushSync(() => {
		set.add(6);
	});

	assert.deepEqual(log, [1, 2, 3, 4, 5, 1, 2, 3, 4, 5, 6]);

	cleanup();
});

test('not invoking reactivity when value is not in the set after changes', () => {
	const set = new SvelteSet([1, 2]);

	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push('has 1', set.has(1));
		});

		render_effect(() => {
			log.push('has 2', set.has(2));
		});

		render_effect(() => {
			log.push('has 3', set.has(3));
		});
	});

	flushSync(() => {
		set.delete(2);
	});

	flushSync(() => {
		set.add(2);
	});

	assert.deepEqual(log, [
		'has 1',
		true,
		'has 2',
		true,
		'has 3',
		false,
		'has 2',
		false,
		'has 3',
		false,
		'has 2',
		true,
		'has 3',
		false
	]);

	cleanup();
});

test('Set.instanceOf', () => {
	assert.equal(new SvelteSet() instanceof Set, true);
});

for (const async of [false, true]) {
	test(`tracks SvelteSet created inside untrack when read outside untrack (async: ${async})`, () => {
		if (async) enable_async_mode_flag();

		let set: SvelteSet<string> | undefined;
		let effect_set: SvelteSet<string> | undefined;
		const derived_log: boolean[] = [];
		const effect_log: boolean[] = [];
		const mutate_log: boolean[] = [];

		push({}, true);
		const cleanup = effect_root(() => {
			const d = derived(() => {
				untrack(() => {
					set ??= new SvelteSet(['a']);
				});
				return set!.has('a');
			});

			const d_mutate = derived(() => {
				let local: SvelteSet<string>;
				untrack(() => {
					local = new SvelteSet();
				});
				local!.add('a');
				return local!.has('a');
			});

			render_effect(() => {
				derived_log.push(get(d));
			});

			render_effect(() => {
				mutate_log.push(get(d_mutate));
			});

			render_effect(() => {
				untrack(() => {
					effect_set ??= new SvelteSet(['x']);
				});
				effect_log.push(effect_set!.has('x'));
			});
		});
		pop();

		try {
			flushSync();
			assert.deepEqual(derived_log, [true]);
			assert.deepEqual(mutate_log, [true]);
			assert.deepEqual(effect_log, [true]);

			flushSync(() => {
				set!.delete('a');
				effect_set!.delete('x');
			});

			assert.deepEqual(derived_log, [true, false]);
			assert.deepEqual(effect_log, [true, false]);
		} finally {
			cleanup();
			if (async) disable_async_mode_flag();
		}
	});
}
