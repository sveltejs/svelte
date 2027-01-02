import { assert, describe, test, vi } from 'vitest';
import { derived } from '../internal/client/reactivity/deriveds.js';
import { eager_effect, effect_root, render_effect } from '../internal/client/reactivity/effects.js';
import { get } from '../internal/client/runtime.js';
import { source, set } from '../internal/client/reactivity/sources.js';
import { disable_async_mode_flag, enable_async_mode_flag } from '../internal/flags/index.js';
import { flushSync, fork, untrack } from '../index-client.js';
import { create_pruner } from './collections.js';
import { SvelteMap } from './map.js';
import { SvelteSet } from './set.js';

const factories = [
	{
		name: 'map',
		create() {
			const map = new SvelteMap<number, string>();
			return {
				read: (key: number) => map.has(key),
				add: (key: number) => map.set(key, 'value'),
				delete: (key: number) => map.delete(key),
				clear: () => map.clear(),
				values: () => [...map.values()]
			};
		}
	},
	{
		name: 'set',
		create() {
			const set = new SvelteSet<number>();
			return {
				read: (key: number) => set.has(key),
				add: (key: number) => set.add(key),
				delete: (key: number) => set.delete(key),
				clear: () => set.clear(),
				values: () => [...set.values()]
			};
		}
	}
];

describe.each(factories)('$name missing entries', ({ create }) => {
	test('only relevant writes notify readers, including after deletion and clear', () => {
		const collection = create();
		const log: boolean[] = [];
		const cleanup = effect_root(() => {
			render_effect(() => {
				log.push(collection.read(1));
			});
		});

		flushSync(() => collection.add(2));
		assert.deepEqual(log, [false]);
		flushSync(() => collection.add(1));
		assert.deepEqual(log, [false, true]);
		flushSync(() => collection.delete(1));
		assert.deepEqual(log, [false, true, false]);
		flushSync(() => collection.clear());
		flushSync(() => collection.add(2));
		flushSync(() => collection.delete(99));
		assert.deepEqual(log, [false, true, false]);
		flushSync(() => collection.add(1));
		flushSync(() => collection.clear());
		flushSync(() => collection.add(2));
		assert.deepEqual(log, [false, true, false, true, false]);
		flushSync(() => collection.add(1));
		flushSync(() => collection.add(1));
		assert.deepEqual(log, [false, true, false, true, false, true]);
		cleanup();
	});

	test('unused missing sources are pruned without breaking disconnected deriveds', async () => {
		const collection = create();
		const d = derived(() => collection.read(1));
		assert.equal(get(d), false);
		const old_source = d.deps![0];

		const cleanup = effect_root(() => {
			render_effect(() => {
				for (let i = 2; i < 100; i++) collection.read(i);
			});
		});
		cleanup();
		await Promise.resolve();

		// Re-reading the disconnected derived must reconnect it to a new source,
		// not just return its cached value from the source that was pruned.
		assert.equal(get(d), false);
		assert.notStrictEqual(d.deps![0], old_source);
		flushSync(() => collection.add(1));
		assert.equal(get(d), true);
	});

	test.each(['delete', 'clear'] as const)(
		'%s invalidates a missing entry inserted in a fork',
		(method) => {
			enable_async_mode_flag();
			const collection = create();
			const d = derived(() => collection.read(1));
			const cleanup = effect_root(() => {
				render_effect(() => {
					get(d);
				});
			});
			let pending: ReturnType<typeof fork> | undefined;

			try {
				pending = fork(() => {
					collection.add(1);
					assert.equal(get(d), true);
					if (method === 'delete') collection.delete(1);
					else collection.clear();
					assert.equal(collection.read(1), false);
					assert.equal(get(d), false);
				});
			} finally {
				pending?.discard();
				cleanup();
				disable_async_mode_flag();
			}
		}
	);

	test('active missing sources survive pruning and clear', async () => {
		const collection = create();
		const log: boolean[] = [];
		const cleanup = effect_root(() => {
			render_effect(() => {
				log.push(collection.read(1));
			});
			render_effect(() => {
				for (let i = 2; i < 100; i++) collection.read(i);
			});
		});
		await Promise.resolve();

		flushSync(() => collection.add(2));
		flushSync(() => collection.clear());
		flushSync(() => collection.add(1));
		assert.deepEqual(log, [false, true]);
		cleanup();
	});

	test('untracked missing reads do not create sources needing pruning', () => {
		const collection = create();
		const queue = vi.spyOn(globalThis, 'queueMicrotask');
		let cleanup = () => {};
		try {
			for (let i = 0; i < 100; i++) collection.read(i);
			assert.equal(queue.mock.calls.length, 0);
			cleanup = effect_root(() => {
				render_effect(() => {
					const calls = queue.mock.calls.length;
					untrack(() => {
						for (let i = 0; i < 100; i++) collection.read(i);
					});
					assert.equal(queue.mock.calls.length, calls);
				});
			});
		} finally {
			cleanup();
			queue.mockRestore();
		}
	});

	test('eager readers see membership and iteration change atomically', () => {
		const collection = create();
		const log: Array<[boolean, number]> = [];
		const cleanup = effect_root(() => {
			eager_effect(() => {
				log.push([collection.read(1), collection.values().length]);
			});
		});
		collection.add(1);
		collection.delete(1);
		collection.add(1);
		collection.clear();
		collection.add(1);
		assert.deepEqual(log, [
			[false, 0],
			[true, 1],
			[false, 0],
			[true, 1],
			[false, 0],
			[true, 1]
		]);
		cleanup();
	});
});

test('pruning waits until pending batches are gone', async () => {
	enable_async_mode_flag();
	const value = source(0);
	const pending = fork(() => set(value, 1));
	const sources = new Map(Array.from({ length: 16 }, (_, i) => [i, source(-1)]));
	const prune = create_pruner(sources, -1);

	try {
		prune();
		await Promise.resolve();
		assert.equal(sources.size, 16);

		pending.discard();
		prune();
		await Promise.resolve();
		assert.equal(sources.size, 0);
	} finally {
		pending.discard();
		disable_async_mode_flag();
	}
});
