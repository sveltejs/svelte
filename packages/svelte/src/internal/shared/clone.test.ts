import { snapshot } from './clone';
import { assert, expectTypeOf, test } from 'vitest';
import { proxy } from '../client/proxy';
import { SvelteMap } from '../../reactivity/map';
import { SvelteSet } from '../../reactivity/set';

function capture_warnings() {
	const warnings: string[] = [];

	// eslint-disable-next-line no-console
	const warn = console.warn;

	// eslint-disable-next-line no-console
	console.warn = (message) => warnings.push(message);

	return () => {
		// eslint-disable-next-line no-console
		console.warn = warn;
		return warnings;
	};
}

test('primitive', () => {
	assert.equal(42, snapshot(42));
});

test('array', () => {
	const array = [1, 2, 3];
	const copy = snapshot(array);

	assert.deepEqual(copy, array);
	assert.notEqual(copy, array);
});

test('object', () => {
	const object = { a: 1, b: 2, c: 3 };
	const copy = snapshot(object);

	assert.deepEqual(copy, object);
	assert.notEqual(copy, object);
});

test('proxied state', () => {
	const object = proxy({
		a: {
			b: {
				c: 1
			}
		}
	});

	const copy = snapshot(object);

	assert.deepEqual(copy, object);
	assert.notEqual(copy, object);

	object.a.b.c = 2;
	assert.equal(copy.a.b.c, 1);
});

test('cycles', () => {
	const object: { self?: any } = {};
	object.self = object;
	const copy = snapshot(object);

	assert.equal(copy.self, copy);
});

test('class with state field', () => {
	class Foo {
		x = 1;
		#y = 2;

		get y() {
			return this.#y;
		}
	}

	const copy = snapshot(new Foo());

	// @ts-expect-error I can't figure out a way to exclude prototype properties
	assert.deepEqual(copy, { x: 1 });
});

test('class with toJSON', () => {
	class Foo {
		x = 1;
		#y = 2;

		get y() {
			return this.#y;
		}

		toJSON() {
			return {
				x: this.x,
				y: this.y
			};
		}
	}

	const copy = snapshot(new Foo());

	assert.deepEqual(copy, { x: 1, y: 2 });
});

test('reactive collections become plain collections with cloned entries', () => {
	const key = proxy({ id: 1 });
	const value = proxy({ x: 1 });
	const map = new SvelteMap([[key, value]]);
	const set = new SvelteSet([value]);
	const copy = snapshot({ map, set, key, value });

	key.id = 2;
	value.x = 2;
	assert.equal(Object.getPrototypeOf(copy.map), Map.prototype);
	assert.equal(Object.getPrototypeOf(copy.set), Set.prototype);
	assert.equal(copy.map.get(copy.key), copy.value);
	assert.ok(copy.set.has(copy.value));
	assert.equal(copy.key.id, 1);
	assert.equal(copy.value.x, 1);
	assert.deepEqual(structuredClone(copy), copy);
});

test('collection keys retain their identity across a snapshot', () => {
	for (const key of [new Date(), /pattern/, new Uint8Array([1])]) {
		const copy = snapshot({ key, map: new Map([[key, 'value']]), set: new Set([key]) });
		assert.notEqual(copy.key, key);
		assert.equal(copy.map.get(copy.key), 'value');
		assert.ok(copy.set.has(copy.key));
	}
});

test('a set containing itself', () => {
	const set = new Set<unknown>();
	set.add(set);
	const copy = snapshot(set);
	assert.notEqual(copy, set);
	assert.ok(copy.has(copy));
});

test('circular collections returned by toJSON', () => {
	class Foo {
		toJSON(): Map<Foo, Set<Foo>> {
			return new Map([[this, new Set([this])]]);
		}
	}
	const value = new Foo();
	const copy = snapshot({ value, alias: value });
	assert.equal(copy.value, copy.alias);
	const [[key, set]] = copy.value;
	assert.equal<unknown>(key, copy.value);
	assert.ok(set.has(key));
});

test('uncloneable value', () => {
	const fn = () => {};

	const warnings = capture_warnings();
	const copy = snapshot(fn);

	assert.equal(fn, copy);
	assert.deepEqual(warnings(), [
		'%c[svelte] state_snapshot_uncloneable\n%cValue cannot be cloned with `$state.snapshot` — the original value was returned\nhttps://svelte.dev/e/state_snapshot_uncloneable'
	]);
});

test('uncloneable properties', () => {
	const object = {
		a: new Map([[() => {}, () => {}]]),
		b: new Set([() => {}]),
		c: [() => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}]
	};

	const warnings = capture_warnings();
	const copy = snapshot(object);

	assert.notEqual(object, copy);
	assert.deepEqual(object.a, copy.a);
	assert.deepEqual(object.b, copy.b);

	assert.notEqual(object.c, copy.c);
	assert.equal(object.c[0], copy.c[0]);

	assert.deepEqual(warnings(), [
		`%c[svelte] state_snapshot_uncloneable
%cThe following properties cannot be cloned with \`$state.snapshot\` — the return value contains the originals:

- <value>.a.entries()[0][0]
- <value>.a.entries()[0][1]
- <value>.b.values()[0]
- <value>.c[0]
- <value>.c[1]
- <value>.c[2]
- <value>.c[3]
- <value>.c[4]
- <value>.c[5]
- <value>.c[6]
https://svelte.dev/e/state_snapshot_uncloneable`
	]);
});

test('many uncloneable properties', () => {
	const array = Array.from({ length: 100 }, () => () => {});

	const warnings = capture_warnings();
	snapshot(array);

	assert.deepEqual(warnings(), [
		`%c[svelte] state_snapshot_uncloneable
%cThe following properties cannot be cloned with \`$state.snapshot\` — the return value contains the originals:

- <value>[0]
- <value>[1]
- <value>[2]
- <value>[3]
- <value>[4]
- <value>[5]
- <value>[6]
- ...and 93 more
https://svelte.dev/e/state_snapshot_uncloneable`
	]);
});

test('collection entries respect no_tojson', () => {
	class Foo {
		x = 1;
		toJSON() {
			return { x: 2 };
		}
	}

	const value = new Foo();
	const data = { map: new Map([[value, value]]), set: new Set([value]) };
	const copy = snapshot(data);
	assert.deepEqual([...copy.map], [[{ x: 2 }, { x: 2 }]]);
	assert.deepEqual([...copy.set], [{ x: 2 }]);
	expectTypeOf(copy.map).toEqualTypeOf<Map<{ x: number }, { x: number }>>();
	expectTypeOf(copy.set).toEqualTypeOf<Set<{ x: number }>>();

	const inspected = snapshot(data, true, true);
	assert.deepEqual([...inspected.map], [[{ x: 1 }, { x: 1 }]]);
	assert.deepEqual([...inspected.set], [{ x: 1 }]);
});

for (const skip_warning of [false, true]) {
	for (const container of ['object', 'array', 'map key', 'map value', 'set']) {
		test(`own __proto__ data in ${container} (skip_warning: ${skip_warning})`, () => {
			const object = JSON.parse('{"__proto__":{"injected":true},"ordinary":42}');
			let copy;

			switch (container) {
				case 'object':
					copy = snapshot(object, skip_warning);
					break;
				case 'array':
					[copy] = snapshot([object], skip_warning);
					break;
				case 'map key':
					[copy] = snapshot(new Map([[object, 1]]), skip_warning).keys();
					break;
				case 'map value':
					copy = snapshot(new Map([[1, object]]), skip_warning).get(1);
					break;
				case 'set':
					[copy] = snapshot(new Set([object]), skip_warning);
					break;
			}

			assert.equal(Object.getPrototypeOf(copy), Object.prototype);
			assert.equal('injected' in copy, false);
			assert.deepEqual(Object.getOwnPropertyDescriptor(copy, '__proto__'), {
				value: { injected: true },
				writable: true,
				enumerable: true,
				configurable: true
			});
			assert.equal(copy.ordinary, 42);
			assert.deepEqual(copy, object);
		});
	}
}

test('own __proto__ data preserves cycles and aliases', () => {
	const object = JSON.parse('{"__proto__":{}}');
	object.__proto__.self = object;
	object.alias = object.__proto__;
	const copy = snapshot(object);

	assert.equal(Object.getPrototypeOf(copy), Object.prototype);
	assert.equal(copy.__proto__.self, copy);
	assert.equal(copy.alias, copy.__proto__);
	assert.notEqual(copy.__proto__, object.__proto__);
});
