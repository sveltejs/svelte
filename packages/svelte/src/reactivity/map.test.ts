import { derived } from '../internal/client/reactivity/deriveds.js';
import { eager_effect, render_effect, effect_root } from '../internal/client/reactivity/effects.js';
import { get } from '../internal/client/runtime.js';
import { proxy } from '../internal/client/proxy.js';
import {
	defer_eager_effects,
	flush_deferred_eager_effects
} from '../internal/client/reactivity/sources.js';
import { flushSync, untrack } from '../index-client.js';
import { push, pop } from '../internal/client/context.js';
import { disable_async_mode_flag, enable_async_mode_flag } from '../internal/flags/index.js';
import { SvelteMap } from './map.js';
import { assert, test } from 'vitest';

test('map.values()', () => {
	const map = new SvelteMap([
		[1, 1],
		[2, 2],
		[3, 3],
		[4, 4],
		[5, 5]
	]);

	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(map.size);
		});

		render_effect(() => {
			log.push(map.has(3));
		});

		render_effect(() => {
			log.push(Array.from(map.values()));
		});
	});

	flushSync(() => {
		map.delete(3);
	});

	flushSync(() => {
		map.clear();
	});

	flushSync(() => {
		map.set(3, 3);
	});

	flushSync(() => {
		map.set(3, 4);
	});

	assert.deepEqual(log, [
		5,
		true,
		[1, 2, 3, 4, 5],
		4,
		false,
		[1, 2, 4, 5],
		0,
		false,
		[],
		1,
		true,
		[3],
		true,
		[4]
	]);

	cleanup();
});

test('map.get(...)', () => {
	const map = new SvelteMap([
		[1, 1],
		[2, 2],
		[3, 3]
	]);

	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push('get 1', map.get(1));
		});

		render_effect(() => {
			log.push('get 2', map.get(2));
		});

		render_effect(() => {
			log.push('get 3', map.get(3));
		});
	});

	flushSync(() => {
		map.delete(2);
	});

	flushSync(() => {
		map.set(2, 2);
	});

	assert.deepEqual(log, ['get 1', 1, 'get 2', 2, 'get 3', 3, 'get 2', undefined, 'get 2', 2]);

	cleanup();
});

test('map.getOrInsert(...)', () => {
	const map = new SvelteMap([
		[2, 2],
		[3, 3]
	]);

	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push('get 1', map.getOrInsert(1, 1));
		});

		render_effect(() => {
			log.push('get 2', map.getOrInsert(2, 2));
		});

		render_effect(() => {
			log.push('get 3', map.getOrInsert(3, 4));
		});
	});

	flushSync(() => {
		map.delete(2);
	});

	flushSync(() => {
		map.set(2, 2);
	});

	assert.deepEqual(log, ['get 1', 1, 'get 2', 2, 'get 3', 3, 'get 2', 2]);

	cleanup();
});

test('map.getOrInsertComputed(...) rejects non-function callbacks', () => {
	const map = new SvelteMap([['present', 1]]);

	for (const callback of [undefined, null, false, 0, 1n, 'callback', Symbol(), {}, []]) {
		for (const key of ['present', 'missing']) {
			assert.throws(() => map.getOrInsertComputed(key, callback as any), TypeError);
		}
	}

	assert.deepEqual(Array.from(map), [['present', 1]]);
});

test('map.getOrInsertComputed(...) passes +0 to the callback for a -0 key', () => {
	const map = new SvelteMap<number, number>();
	const value = map.getOrInsertComputed(-0, (key) => 1 / key);

	assert.equal(value, Infinity);
});

test('map.getOrInsertComputed(...) does not call callbacks for existing keys', () => {
	const map = new SvelteMap<string, number | undefined>([
		['present', 1],
		['undefined', undefined]
	]);
	const callback = () => {
		throw new Error('callback should not be called');
	};

	assert.equal(map.getOrInsertComputed('present', callback), 1);
	assert.equal(map.getOrInsertComputed('undefined', callback), undefined);
	assert.deepEqual(Array.from(map), [
		['present', 1],
		['undefined', undefined]
	]);
});

test('map.getOrInsertComputed(...)', () => {
	const map = new SvelteMap([
		[2, 2],
		[3, 3]
	]);

	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(
				'get 1',
				map.getOrInsertComputed(1, (k) => k)
			);
		});

		render_effect(() => {
			log.push(
				'get 2',
				map.getOrInsertComputed(2, (k) => k)
			);
		});

		render_effect(() => {
			log.push(
				'get 3',
				map.getOrInsertComputed(3, () => 4)
			);
		});
	});

	flushSync(() => {
		map.delete(2);
	});

	flushSync(() => {
		map.set(2, 2);
	});

	assert.deepEqual(log, ['get 1', 1, 'get 2', 2, 'get 3', 3, 'get 2', 2]);

	cleanup();
});

test('map.has(...)', () => {
	const map = new SvelteMap([
		[1, 1],
		[2, 2],
		[3, 3]
	]);

	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push('has 1', map.has(1));
		});

		render_effect(() => {
			log.push('has 2', map.has(2));
		});

		render_effect(() => {
			log.push('has 3', map.has(3));
		});
	});

	flushSync(() => {
		map.delete(2);
	});

	flushSync(() => {
		map.set(2, 2);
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

test('map.forEach(...)', () => {
	const map = new SvelteMap([
		[1, 1],
		[2, 2],
		[3, 3]
	]);

	const log: any = [];
	const this_arg = {};

	map.forEach(function (this: unknown, ...args) {
		log.push([...args, this]);
	}, this_arg);

	assert.deepEqual(log, [
		[1, 1, map, this_arg],
		[2, 2, map, this_arg],
		[3, 3, map, this_arg]
	]);
});

test('map.delete(...)', () => {
	const map = new SvelteMap([
		[1, 1],
		[2, 2],
		[3, 3]
	]);

	assert.equal(map.delete(3), true);
	assert.equal(map.delete(3), false);

	assert.deepEqual(Array.from(map.values()), [1, 2]);
});

test('map handling of undefined values', () => {
	const map = new SvelteMap();

	const log: any = [];

	const cleanup = effect_root(() => {
		map.set(1, undefined);

		render_effect(() => {
			log.push(map.get(1));
		});

		flushSync(() => {
			map.delete(1);
		});

		flushSync(() => {
			map.set(1, 1);
		});
	});

	assert.deepEqual(log, [undefined, undefined, 1]);

	cleanup();
});

test('map.has() and map.get() with undefined values', () => {
	const map = new SvelteMap<string, undefined | string>([['foo', undefined]]);

	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push('has', map.has('foo'));
		});

		render_effect(() => {
			log.push('get', map.get('foo'));
		});

		flushSync(() => {
			map.delete('foo');
		});

		flushSync(() => {
			map.set('bar', undefined);
		});
	});

	assert.deepEqual(log, [
		'has',
		true,
		'get',
		undefined,
		'has',
		false,
		'get',
		undefined,
		// set('bar') bumps version, causing has('foo')/get('foo') effects to re-run
		'has',
		false,
		'get',
		undefined
	]);

	assert.equal(map.has('bar'), true);
	assert.equal(map.get('bar'), undefined);

	cleanup();
});

test('map.delete() triggers size reactivity for keys without per-key sources', () => {
	const map = new SvelteMap([
		[1, 'a'],
		[2, 'b']
	]);

	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(map.size);
		});

		// delete key 2 which was never individually read (no per-key source)
		flushSync(() => {
			map.delete(2);
		});
	});

	assert.deepEqual(log, [2, 1]);

	cleanup();
});

test('not invoking reactivity when value is not in the map after changes', () => {
	const map = new SvelteMap([[1, 1]]);

	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(map.get(1));
		});

		render_effect(() => {
			log.push(map.get(2));
		});

		flushSync(() => {
			map.delete(1);
		});

		flushSync(() => {
			map.set(1, 1);
		});
	});

	assert.deepEqual(log, [1, undefined, undefined, undefined, 1, undefined]);

	cleanup();
});

test('Map.instanceOf', () => {
	assert.equal(new SvelteMap() instanceof Map, true);
});

test('map.keys() is not notified when an existing unread key is set to a new value', () => {
	const map = new SvelteMap([
		[1, 'a'],
		[2, 'b']
	]);

	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(Array.from(map.keys()));
		});
	});

	flushSync(() => {
		map.set(1, 'c');
	});

	flushSync(() => {
		map.set(1, 'd');
	});

	flushSync(() => {
		map.set(3, 'e');
	});

	assert.deepEqual(log, [
		[1, 2],
		[1, 2, 3]
	]);

	cleanup();
});

test('map.keys() is not notified when updating keys added via set() or read individually', () => {
	const map = new SvelteMap<number, string>();
	map.set(1, 'a');
	map.set(2, 'x');

	const keys_log: number[][] = [];
	const value_log: Array<string | undefined> = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			keys_log.push(Array.from(map.keys()));
		});

		render_effect(() => {
			value_log.push(map.get(2));
		});
	});

	// update unread key that was added via set() before tracking
	flushSync(() => {
		map.set(1, 'b');
	});

	// update key 2 which has an individual get(2) subscriber
	flushSync(() => {
		map.set(2, 'y');
	});

	// add key 3 (notifies keys())
	flushSync(() => {
		map.set(3, 'z');
	});

	// update unread key 3 added via set() after tracking
	flushSync(() => {
		map.set(3, 'w');
	});

	assert.deepEqual(keys_log, [
		[1, 2],
		[1, 2, 3]
	]);
	assert.deepEqual(value_log, ['x', 'y']);

	cleanup();
});

test('derived that misses get() and inserts inside untrack still updates on later set()', () => {
	const map = new SvelteMap<number, string>();
	const log: string[] = [];

	const d = derived(() => {
		const value = map.get(1);
		if (!value) {
			untrack(() => {
				map.set(1, 'pending');
			});
			return 'pending';
		}
		return value;
	});

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(get(d));
		});
	});

	flushSync(() => {
		map.set(1, 'ready');
	});

	assert.deepEqual(log, ['pending', 'ready']);

	cleanup();
});

test('value iteration before an untracked insertion updates on later set()', () => {
	const map = new SvelteMap<number, string>();
	const log: string[][] = [];
	const d = derived(() => {
		const values = [...map.values()];
		if (!values.length) untrack(() => map.set(1, 'pending'));
		return values.length ? values : ['pending'];
	});

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(get(d));
		});
	});

	flushSync(() => map.set(1, 'ready'));
	assert.deepEqual(log, [['pending'], ['ready']]);
	cleanup();
});

test('disconnected derived that inserts a missing key inside untrack updates on later set()', () => {
	const map = new SvelteMap<number, string>();
	const d = derived(() => {
		const value = map.get(1);
		if (!value) untrack(() => map.set(1, 'pending'));
		return value ?? 'pending';
	});

	assert.equal(get(d), 'pending');
	flushSync(() => map.set(1, 'ready'));
	assert.equal(get(d), 'ready');
});

test('eager effects reading an individual key and entries fire once per value update', () => {
	const map = new SvelteMap([[1, 'a']]);
	const log: Array<[string | undefined, Array<[number, string]>]> = [];

	const cleanup = effect_root(() => {
		eager_effect(() => {
			log.push([map.get(1), [...map.entries()]]);
		});
	});

	map.set(1, 'b');
	map.set(1, 'b');

	assert.deepEqual(log, [
		['a', [[1, 'a']]],
		['b', [[1, 'b']]]
	]);

	cleanup();
});

test('eager effects reading keys and cached values observe atomic mutations', () => {
	const map = new SvelteMap<number, string>();
	const values = derived(() => [...map.values()]);
	const log: Array<[number[], string[], string | undefined, boolean, number]> = [];

	const cleanup = effect_root(() => {
		eager_effect(() => {
			log.push([[...map.keys()], get(values), map.get(1), map.has(1), map.size]);
		});
	});

	map.set(1, 'a');
	map.set(2, 'b');
	map.set(1, 'a2');
	map.delete(1);
	map.delete(1);
	map.set(3, 'c');
	map.set(1, 'a3');
	map.clear();
	map.clear();
	map.set(1, 'a4');
	map.set(1, 'a5');

	assert.deepEqual(log, [
		[[], [], undefined, false, 0],
		[[1], ['a'], 'a', true, 1],
		[[1, 2], ['a', 'b'], 'a', true, 2],
		[[1, 2], ['a2', 'b'], 'a2', true, 2],
		[[2], ['b'], undefined, false, 1],
		[[2, 3], ['b', 'c'], undefined, false, 2],
		[[2, 3, 1], ['b', 'c', 'a3'], 'a3', true, 3],
		[[], [], undefined, false, 0],
		[[1], ['a4'], 'a4', true, 1],
		[[1], ['a5'], 'a5', true, 1]
	]);

	cleanup();
});

test.each(['set', 'delete', 'clear'] as const)(
	'map.%s() preserves an enclosing eager-effect deferral',
	(method) => {
		const map = new SvelteMap([[1, 'a']]);
		const log: string[][] = [];

		const cleanup = effect_root(() => {
			eager_effect(() => {
				log.push([...map.values()]);
			});
		});

		defer_eager_effects();

		try {
			if (method === 'set') {
				map.set(1, 'b');
			} else if (method === 'delete') {
				map.delete(1);
			} else {
				map.clear();
			}

			assert.deepEqual(log, [['a']]);
		} finally {
			flush_deferred_eager_effects();
			cleanup();
		}

		assert.deepEqual(log, [['a'], method === 'set' ? ['b'] : []]);
	}
);

for (const throws of [false, true]) {
	test.each(['set', 'delete', 'clear'] as const)(
		`map.%s() preserves an enclosing array mutation's deferral (throws: ${throws})`,
		(method) => {
			const map = new SvelteMap([[1, 'a']]);
			const array = proxy([3, 1, 2]);
			const log: Array<[number[], string[]]> = [];

			const cleanup = effect_root(() => {
				eager_effect(() => {
					log.push([[...array], [...map.values()]]);
				});
			});

			const sort = () => {
				array.sort((a, b) => {
					if (method === 'set') {
						map.set(1, 'b');
					} else if (method === 'delete') {
						map.delete(1);
					} else {
						map.clear();
					}

					assert.deepEqual(log, [[[3, 1, 2], ['a']]]);
					if (throws) throw new Error('boom');
					return a - b;
				});
			};

			try {
				if (throws) assert.throws(sort, /boom/);
				else sort();

				const values = throws ? [3, 1, 2] : [1, 2, 3];
				const entries = method === 'set' ? ['b'] : [];
				const expected = [
					[[3, 1, 2], ['a']],
					[values, entries]
				];
				assert.deepEqual(log, expected);

				// Both the map and array must have released their own deferral level.
				map.set(2, 'c');
				assert.deepEqual(log, [...expected, [values, [...entries, 'c']]]);
			} finally {
				cleanup();
			}
		}
	);
}

test('map.keys() updates when a batch changes keys without changing the final size', () => {
	const map = new SvelteMap<number, string | undefined>([
		[1, 'a'],
		[2, 'b']
	]);
	const keys = derived(() => [...map.keys()]);
	const direct_log: number[][] = [];
	const derived_log: number[][] = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			direct_log.push([...map.keys()]);
		});
		render_effect(() => {
			derived_log.push(get(keys));
		});
	});

	flushSync(() => {
		map.delete(1);
		map.set(3, 'c');
	});

	flushSync(() => {
		map.delete(2);
		map.set(2, 'b');
	});

	flushSync(() => {
		map.clear();
		map.set(4, 'd');
		map.set(5, 'e');
	});

	flushSync(() => {
		map.set(4, 'D');
		map.delete(99);
	});

	flushSync(() => map.clear());
	flushSync(() => map.set(6, undefined));

	const expected = [[1, 2], [2, 3], [3, 2], [4, 5], [], [6]];
	assert.deepEqual(direct_log, expected);
	assert.deepEqual(derived_log, expected);

	cleanup();
});

test('eager_effect iterating entries fires once per SvelteMap mutation', () => {
	const map = new SvelteMap<number, string>();
	const log: Array<Array<[number, string]>> = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			map.get(99);
		});

		eager_effect(() => {
			log.push([...map.entries()]);
		});
	});

	map.set(1, 'a');
	map.set(2, 'b');
	map.set(1, 'a2');
	map.delete(1);
	map.set(3, 'c');
	map.clear();

	assert.deepEqual(log, [
		[],
		[[1, 'a']],
		[
			[1, 'a'],
			[2, 'b']
		],
		[
			[1, 'a2'],
			[2, 'b']
		],
		[[2, 'b']],
		[
			[2, 'b'],
			[3, 'c']
		],
		[]
	]);

	cleanup();
});

for (const async of [false, true]) {
	test(`tracks SvelteMap created inside untrack when read outside untrack (async: ${async})`, () => {
		if (async) enable_async_mode_flag();

		let map: SvelteMap<string, number> | undefined;
		let has_map: SvelteMap<string, number> | undefined;
		let effect_map: SvelteMap<string, number> | undefined;
		const get_log: Array<number | undefined> = [];
		const has_log: boolean[] = [];
		const effect_log: Array<number | undefined> = [];
		const mutate_log: Array<number | undefined> = [];

		push({}, true);
		const cleanup = effect_root(() => {
			const d_get = derived(() => {
				untrack(() => {
					map ??= new SvelteMap([['a', 1]]);
				});
				return map!.get('a');
			});

			const d_has = derived(() => {
				untrack(() => {
					has_map ??= new SvelteMap([['a', 1]]);
				});
				return has_map!.has('a');
			});

			const d_mutate = derived(() => {
				let local: SvelteMap<string, number>;
				untrack(() => {
					local = new SvelteMap([['a', 1]]);
				});
				local!.set('a', 2);
				return local!.get('a');
			});

			render_effect(() => {
				get_log.push(get(d_get));
			});

			render_effect(() => {
				has_log.push(get(d_has));
			});

			render_effect(() => {
				mutate_log.push(get(d_mutate));
			});

			render_effect(() => {
				untrack(() => {
					effect_map ??= new SvelteMap([['a', 10]]);
				});
				effect_log.push(effect_map!.get('a'));
			});
		});
		pop();

		try {
			flushSync();
			assert.deepEqual(get_log, [1]);
			assert.deepEqual(has_log, [true]);
			assert.deepEqual(mutate_log, [2]);
			assert.deepEqual(effect_log, [10]);

			flushSync(() => {
				map!.set('a', 2);
				has_map!.delete('a');
				effect_map!.set('a', 20);
			});

			assert.deepEqual(get_log, [1, 2]);
			assert.deepEqual(has_log, [true, false]);
			assert.deepEqual(effect_log, [10, 20]);
		} finally {
			cleanup();
			if (async) disable_async_mode_flag();
		}
	});
}
