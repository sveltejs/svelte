import { derived } from '../internal/client/reactivity/deriveds.js';
import { eager_effect, render_effect, effect_root } from '../internal/client/reactivity/effects.js';
import { proxy } from '../internal/client/proxy.js';
import { get } from '../internal/client/runtime.js';
import { flushSync, untrack } from '../index-client.js';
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

test('eager_effect fires once per SvelteMap mutation', () => {
	const map = new SvelteMap<number, string>();
	const log: Array<{ size: number; entries: Array<[number, string]> }> = [];

	const cleanup = effect_root(() => {
		// Subscribe another reaction to `#missing` so updating an existing key
		// also exercises the `#missing` fallback alongside the per-key source.
		render_effect(() => {
			map.get(99);
		});

		eager_effect(() => {
			log.push({ size: map.size, entries: [...map.entries()] });
		});
	});

	map.set(1, 'a');
	map.set(2, 'b');
	map.set(1, 'a2');
	map.delete(1);
	map.set(3, 'c');
	map.clear();

	assert.deepEqual(log, [
		{ size: 0, entries: [] },
		{ size: 1, entries: [[1, 'a']] },
		{
			size: 2,
			entries: [
				[1, 'a'],
				[2, 'b']
			]
		},
		{
			size: 2,
			entries: [
				[1, 'a2'],
				[2, 'b']
			]
		},
		{ size: 1, entries: [[2, 'b']] },
		{
			size: 2,
			entries: [
				[2, 'b'],
				[3, 'c']
			]
		},
		{ size: 0, entries: [] }
	]);

	cleanup();
});

test('nested eager_effect deferral with array methods and exceptions', () => {
	const arr = proxy([3, 1, 2]);
	const map = new SvelteMap<number, number>();
	const log: Array<{ arr: number[]; entries: Array<[number, number]> }> = [];

	const cleanup = effect_root(() => {
		eager_effect(() => {
			log.push({ arr: [...arr], entries: [...map.entries()] });
		});
	});

	let calls = 0;
	arr.sort((a, b) => {
		map.set(++calls, a - b);
		return a - b;
	});

	assert.equal(log.length, 2);
	assert.deepEqual(log[1].arr, [1, 2, 3]);
	assert.equal(log[1].entries.length, calls);

	// Throwing inside a deferred array method must not leave eager effects permanently deferred.
	assert.throws(() => {
		arr.sort(() => {
			throw new Error('boom');
		});
	}, /boom/);

	map.set(99, 99);
	assert.equal(log.length, 3);
	assert.equal(log[2].entries.at(-1)?.[0], 99);

	cleanup();
});
