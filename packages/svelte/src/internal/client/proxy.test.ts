import { proxy } from './proxy';
import { render_effect, effect_root } from './reactivity/effects.js';
import { flushSync } from '../../index-client.js';
import { assert, test } from 'vitest';
import { disable_async_mode_flag, enable_async_mode_flag } from '../flags';
import { fork } from './reactivity/batch';
import { tag_proxy } from './dev/tracing';
import { PROXY_PATH_SYMBOL } from './constants';

import { snapshot } from '../shared/clone.js';

test('preserves ordinary object semantics for inherited property names', () => {
	for (const prop of ['toString', 'valueOf', 'constructor', 'hasOwnProperty']) {
		const state = proxy<Record<string, unknown>>({});
		const inherited = state[prop];

		delete state[prop];
		assert.equal(state[prop], inherited);
		assert.equal(prop in state, true);

		state[prop] = 'own';
		state.other = 'own';

		assert.equal(state[prop], 'own');
		assert.equal(Object.hasOwn(state, prop), true);
		assert.deepEqual(Object.keys(state), [prop, 'other']);
		assert.deepEqual({ ...state }, { [prop]: 'own', other: 'own' });

		delete state[prop];

		assert.equal(state[prop], inherited);
		assert.equal(prop in state, true);
		assert.equal(Object.hasOwn(state, prop), false);
		assert.deepEqual(Object.keys(state), ['other']);
	}
});

test('preserves ordinary object semantics for inherited array properties', () => {
	const state = proxy([]);
	const inherited = state.map;

	Reflect.set(state, 'map', 'own');

	assert.equal<unknown>(Reflect.get(state, 'map'), 'own');
	assert.equal(Object.hasOwn(state, 'map'), true);
	assert.deepEqual(Object.keys(state), ['map']);

	Reflect.deleteProperty(state, 'map');

	assert.equal(state.map, inherited);
	assert.equal('map' in state, true);
	assert.equal(Object.hasOwn(state, 'map'), false);
	assert.deepEqual(Object.keys(state), []);
});

test('assigning an inherited accessor or read-only property adds no own property', () => {
	const object = proxy({});
	Reflect.set(object, '__proto__', { polluted: true });

	assert.deepEqual(Object.keys(object), []);
	assert.equal(Object.getPrototypeOf(snapshot(object)), Object.prototype);

	const array = proxy([]);
	Reflect.set(array, Symbol.unscopables, 'own');

	assert.equal(Object.hasOwn(array, Symbol.unscopables), false);
});

test('assigning an inherited name to a non-extensible object adds no own property', () => {
	for (const target of [Object.freeze({}), Object.preventExtensions({})]) {
		const object = proxy(target);
		Reflect.set(object, 'toString', 'own');

		assert.equal(Object.hasOwn(object, 'toString'), false);
		assert.deepEqual(Object.keys(object), []);
	}
});

test('does not mutate the original object', () => {
	const original = { x: 1 };
	const state = proxy(original);

	state.x = 2;

	assert.equal(original.x, 1);
	assert.equal(state.x, 2);
});

test('preserves getters', () => {
	let count = 0;
	const original = {
		count: 0,
		get x() {
			this.count += 1;
			count += 1;
			return 42;
		}
	};

	const state = proxy(original);

	// eslint-disable-next-line @typescript-eslint/no-unused-expressions
	state.x;
	// eslint-disable-next-line @typescript-eslint/no-unused-expressions
	state.x;

	assert.equal(original.count, 0);
	assert.equal(count, 2);
	assert.equal(state.count, 2);
});

test('defines a property', () => {
	const original = { y: 0 };
	const state = proxy<any>(original);

	let value = 0;

	Object.defineProperty(state, 'x', {
		value: 1
	});
	Object.defineProperty(state, 'y', {
		value: 1
	});

	assert.equal(state.x, 1);
	assert.deepEqual(Object.getOwnPropertyDescriptor(state, 'x'), {
		configurable: true,
		writable: true,
		value: 1,
		enumerable: true
	});

	assert.ok(!('x' in original));
	assert.deepEqual(Object.getOwnPropertyDescriptor(original, 'y'), {
		configurable: true,
		writable: true,
		value: 0,
		enumerable: true
	});

	assert.throws(
		() =>
			Object.defineProperty(state, 'x', {
				get: () => value,
				set: (v) => (value = v)
			}),
		/state_descriptors_fixed/
	);
});

test('does not re-proxy proxies', () => {
	const inner = proxy({ count: 0 });
	const outer = proxy({ inner });

	assert.equal(inner.count, 0);
	assert.equal(outer.inner.count, 0);

	inner.count += 1;

	assert.equal(inner.count, 1);
	assert.equal(outer.inner.count, 1);
});

test('deletes a property', () => {
	const state = proxy({ a: 1, b: 2 } as { a?: number; b?: number; c?: number });

	delete state.a;
	assert.equal(JSON.stringify(state), '{"b":2}');
	delete state.a;

	// deleting a non-existent property should succeed
	delete state.c;
});

test('handles array.push', () => {
	const original = [1, 2, 3];
	const state = proxy(original);

	state.push(4);
	assert.deepEqual(original.length, 3);
	assert.deepEqual(original, [1, 2, 3]);
	assert.deepEqual(state.length, 4);
	assert.deepEqual(state, [1, 2, 3, 4]);
});

test('handles array mutation', () => {
	const original = [1, 2, 3];
	const state = proxy(original);

	state[3] = 4;
	assert.deepEqual(original.length, 3);
	assert.deepEqual(original, [1, 2, 3]);
	assert.deepEqual(state.length, 4);
	assert.deepEqual(state, [1, 2, 3, 4]);
});

test('handles array length mutation', () => {
	const original = [1, 2, 3];
	const state = proxy(original);

	state.length = 0;
	assert.deepEqual(original.length, 3);
	assert.deepEqual(original, [1, 2, 3]);
	assert.deepEqual(original[0], 1);
	assert.deepEqual(state.length, 0);
	assert.deepEqual(state, []);
	assert.deepEqual(state[0], undefined);
});

test('array length ignores keys that are not array indices', () => {
	const keys = ['', ' ', '05', '1e2', '1.0', '-0', '-1', '4294967295', '4294967296', 'foo'];

	for (const key of keys) {
		const plain: any[] = [];
		const state: any[] = proxy([]);

		plain[key as any] = 'x';
		state[key as any] = 'x';

		assert.equal(plain.length, 0, key);
		assert.equal(state.length, 0, key);
		assert.deepEqual(state, plain, key);
	}

	// canonical indices, including the highest valid one, still extend the length
	const state: any[] = proxy([]);
	state['3'] = 'x';
	assert.equal(state.length, 4);

	state['4294967294'] = 'x';
	assert.equal(state.length, 4294967295);
});

test('deleting or truncating an accessor does not invoke its getter', () => {
	const getter = { get: () => assert.fail('read'), configurable: true, enumerable: true };

	const accessor = proxy(Object.defineProperty({}, 'value', getter));
	Reflect.deleteProperty(accessor, 'value');
	assert.deepEqual(Object.keys(accessor), []);

	const items = proxy(Object.defineProperty([0], 0, getter));
	items.length = 0;
	assert.equal(items.length, 0);
});

test('proxy labelling preserves hook receivers and errors', () => {
	const object = {
		[PROXY_PATH_SYMBOL](label: string) {
			assert.strictEqual(this, object);
			assert.equal(label, 'object');
			throw new Error('label failure');
		}
	};

	assert.throws(() => tag_proxy(object, 'object'), /label failure/);
});

for (const async of [false, true]) {
	for (const operation of ['overwrite', 'delete', 'truncate'] as const) {
		test(`can ${operation} an unread revoked proxy (async: ${async})`, () => {
			if (async) enable_async_mode_flag();

			try {
				const { proxy: child, revoke } = Proxy.revocable({}, {});
				const original = { child };
				const object = proxy<{ child?: object | null }>(original);
				const array = proxy([child]);
				revoke();

				if (operation === 'overwrite') {
					object.child = null;
					assert.equal(object.child, null);
					assert.equal('child' in object, true);
				} else if (operation === 'delete') {
					delete object.child;
					assert.equal('child' in object, false);
					assert.deepEqual(Object.keys(object), []);
				} else {
					array.length = 0;
					assert.equal(array.length, 0);
					assert.equal(0 in array, false);
					assert.deepEqual(Object.keys(array), []);
				}

				assert.strictEqual(original.child, child);
			} finally {
				if (async) disable_async_mode_flag();
			}
		});
	}
}

for (const commit of [false, true]) {
	test(`${commit ? 'commits' : 'discards'} fork-local cleanup of unread revoked proxies`, async () => {
		enable_async_mode_flag();

		try {
			const { proxy: child, revoke } = Proxy.revocable({}, {});
			const original = { child };
			const overwritten = proxy<{ child: object | null }>(original);
			const deleted = proxy<{ child?: object }>(original);
			const array = proxy([child]);
			revoke();

			const pending = fork(() => {
				overwritten.child = null;
				delete deleted.child;
				array.length = 0;

				assert.equal(overwritten.child, null);
				assert.equal('child' in deleted, false);
				assert.equal(0 in array, false);
				assert.equal(array.length, 0);
			});

			assert.equal('child' in overwritten, true);
			assert.deepEqual(Object.keys(deleted), ['child']);
			assert.deepEqual(Object.keys(array), ['0']);
			assert.equal(array.length, 1);

			if (commit) {
				await pending.commit();
				assert.equal(overwritten.child, null);
				assert.deepEqual(Object.keys(deleted), []);
				assert.deepEqual(Object.keys(array), []);
				assert.equal(array.length, 0);
			} else {
				pending.discard();
				assert.strictEqual(overwritten.child, child);
				assert.strictEqual(Object.getOwnPropertyDescriptor(deleted, 'child')?.value, child);
				assert.strictEqual(array[0], child);
				assert.equal(array.length, 1);
			}

			// Relabelling also traverses sources retained by a discarded fork.
			tag_proxy(overwritten, 'overwritten');
			tag_proxy(deleted, 'deleted');
			tag_proxy(array, 'array');

			assert.strictEqual(original.child, child);
		} finally {
			disable_async_mode_flag();
		}
	});
}

test('discards fork-local proxy changes', () => {
	enable_async_mode_flag();

	try {
		const added = proxy<{ x?: number; y?: undefined }>({});
		fork(() => {
			added.x = 1;
			added.y = undefined;
			assert.equal('x' in added, true);
			assert.equal('y' in added, true);
			assert.deepEqual(Object.keys(added), ['x', 'y']);
		}).discard();

		assert.equal('x' in added, false);
		assert.equal('y' in added, false);
		assert.deepEqual(Object.keys(added), []);

		const updated = proxy({ x: 1 });
		fork(() => {
			updated.x = 2;
		}).discard();

		assert.equal(updated.x, 1);
		assert.deepEqual(Object.keys(updated), ['x']);

		const populated = proxy([1, 2]);
		fork(() => {
			populated.length = 0;
			assert.deepEqual(populated, []);
		}).discard();

		assert.deepEqual(populated, [1, 2]);

		const truncated = proxy<number[]>([]);
		void truncated[0];
		void truncated[1];

		fork(() => {
			truncated.push(1, 2);
			truncated.length = 0;
			assert.equal(0 in truncated, false);
			assert.deepEqual(Object.keys(truncated), []);
			assert.equal(truncated.length, 0);
		}).discard();

		assert.deepEqual(truncated, []);

		const original = { x: { value: 1 } };
		const deleted = proxy(original);
		fork(() => {
			Reflect.deleteProperty(deleted, 'x');
			assert.equal('x' in deleted, false);
			assert.deepEqual(Object.keys(deleted), []);
		}).discard();

		// the restored value is state, not the original object
		deleted.x.value = 2;
		assert.equal(deleted.x.value, 2);
		assert.equal(Object.getOwnPropertyDescriptor(deleted, 'x')?.value, deleted.x);
		assert.equal(original.x.value, 1);
		assert.deepEqual(Object.keys(deleted), ['x']);
	} finally {
		disable_async_mode_flag();
	}
});

test('keeps fork-local proxy changes when a fork is committed', async () => {
	enable_async_mode_flag();

	try {
		const readded = proxy<{ x?: number }>({ x: 1 });
		const array = proxy([1]);

		await fork(() => {
			delete readded.x;
			readded.x = 1;
			assert.deepEqual(Object.keys(readded), ['x']);

			array.length = 0;
			array[0] = 0;
			assert.equal(array.length, 1);

			array[4] = 4;
			array[1] = 1;
			assert.equal(array.length, 5);
		}).commit();

		assert.equal(readded.x, 1);
		assert.deepEqual(Object.keys(readded), ['x']);
		assert.equal(array.length, 5);
	} finally {
		disable_async_mode_flag();
	}
});

test('notifies key readers when a property is added with Object.defineProperty', () => {
	const state: Record<string, number> = proxy({ a: 1 });
	const log: string[] = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(Object.keys(state).join());
		});
	});

	flushSync(() => {
		Object.defineProperty(state, 'b', {
			value: 2,
			writable: true,
			enumerable: true,
			configurable: true
		});
	});

	assert.deepEqual(log, ['a', 'a,b']);

	cleanup();
});

test('notifies key readers when a deleted property is restored with Object.defineProperty', () => {
	const state: Record<string, number> = proxy({ a: 1, b: 2 });
	const log: string[] = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(JSON.stringify(state));
		});
	});

	flushSync(() => {
		delete state.b;
	});

	flushSync(() => {
		Object.defineProperty(state, 'b', {
			value: 3,
			writable: true,
			enumerable: true,
			configurable: true
		});
	});

	assert.deepEqual(log, ['{"a":1,"b":2}', '{"a":1}', '{"a":1,"b":3}']);

	cleanup();
});

test('notifies key readers when a property shadowing an inherited one is added with Object.defineProperty', () => {
	const state: Record<string, unknown> = proxy({ a: 1 });
	const log: string[] = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(Object.keys(state).join());
		});
	});

	flushSync(() => {
		Object.defineProperty(state, 'toString', {
			value: 2,
			writable: true,
			enumerable: true,
			configurable: true
		});
	});

	assert.deepEqual(log, ['a', 'a,toString']);

	cleanup();
});

test('effect teardowns see the keys from before Object.defineProperty added one', () => {
	const state: Record<string, number> = proxy({ a: 1 });
	const log: string[] = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push('run:' + Object.keys(state).join());

			return () => {
				log.push('teardown:' + Object.keys(state).join());
			};
		});
	});

	flushSync(() => {
		Object.defineProperty(state, 'b', {
			value: 2,
			writable: true,
			enumerable: true,
			configurable: true
		});
	});

	assert.deepEqual(log, ['run:a', 'teardown:a', 'run:a,b']);

	cleanup();
});

test('discards a property added with Object.defineProperty inside of a fork', () => {
	enable_async_mode_flag();

	try {
		const added: Record<string, number> = proxy({});

		fork(() => {
			Object.defineProperty(added, 'x', {
				value: 1,
				writable: true,
				enumerable: true,
				configurable: true
			});

			assert.deepEqual(Object.keys(added), ['x']);
		}).discard();

		assert.equal('x' in added, false);
		assert.deepEqual(Object.keys(added), []);
	} finally {
		disable_async_mode_flag();
	}
});

test('proxies an object added with Object.defineProperty', () => {
	const state: Record<string, { n: number }> = proxy({});
	const value = { n: 1 };

	Object.defineProperty(state, 'x', {
		value,
		writable: true,
		enumerable: true,
		configurable: true
	});

	assert.notEqual(state.x, value);
	assert.equal(state.x.n, 1);
});
