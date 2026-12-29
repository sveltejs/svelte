import { snapshot } from './clone';
import { assert, test } from 'vitest';
import { proxy } from '../client/proxy';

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

test('reactive class', () => {
	class SvelteMap<T, U> extends Map<T, U> {
		constructor(init?: Iterable<[T, U]>) {
			super(init);
		}
	}

	const map = new SvelteMap([[1, 2]]);
	const copy = snapshot(map);

	assert.ok(copy instanceof Map);
	assert.notOk(copy instanceof SvelteMap);

	assert.equal(copy.get(1), 2);
});

test('map values are deep-cloned', () => {
	const map = new Map([['a', { x: 1 }]]);
	const copy = snapshot(map);

	assert.notEqual(copy.get('a'), map.get('a'));

	map.get('a')!.x = 99;
	assert.equal(copy.get('a')!.x, 1);
});

test('map keys are deep-cloned', () => {
	const key = { id: 1 };
	const map = new Map([[key, 'value']]);
	const copy = snapshot(map);
	const [copy_key] = copy.keys();

	assert.notEqual(copy_key, key);

	key.id = 99;
	assert.equal(copy_key.id, 1);
});

test('set entries are deep-cloned', () => {
	const item = { x: 1 };
	const set = new Set([item]);
	const copy = snapshot(set);
	const [copy_item] = copy;

	assert.notEqual(copy_item, item);

	item.x = 99;
	assert.equal(copy_item.x, 1);
});

test('cycles and aliases through maps are preserved', () => {
	const shared = { x: 1 };
	const object: { shared: typeof shared; map: Map<string, any> } = {
		shared,
		map: new Map([['shared', shared]])
	};
	object.map.set('self', object);

	const copy = snapshot(object);

	assert.equal(copy.map.get('self'), copy);
	assert.equal(copy.map.get('shared'), copy.shared);
	assert.notEqual(copy.shared, shared);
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
		a: () => {},
		b: () => {},
		c: [() => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}]
	};

	const warnings = capture_warnings();
	const copy = snapshot(object);

	assert.notEqual(object, copy);
	assert.equal(object.a, copy.a);
	assert.equal(object.b, copy.b);

	assert.notEqual(object.c, copy.c);
	assert.equal(object.c[0], copy.c[0]);

	assert.deepEqual(warnings(), [
		`%c[svelte] state_snapshot_uncloneable
%cThe following properties cannot be cloned with \`$state.snapshot\` — the return value contains the originals:

- <value>.a
- <value>.b
- <value>.c[0]
- <value>.c[1]
- <value>.c[2]
- <value>.c[3]
- <value>.c[4]
- <value>.c[5]
- <value>.c[6]
- <value>.c[7]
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
