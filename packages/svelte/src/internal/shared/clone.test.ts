import { snapshot } from './clone';
import { assert, test } from 'vitest';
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

test('null-prototype object containing proxied state', () => {
	const items = proxy([{ category: 'a', n: 1 }]);
	const grouped: Record<string, Array<{ category: string; n: number }>> = Object.assign(
		Object.create(null),
		{ a: items }
	);

	assert.equal(Object.getPrototypeOf(grouped), null);

	const warnings = capture_warnings();
	const copy = snapshot(grouped);

	assert.deepEqual(warnings(), []);
	assert.notEqual(copy, grouped);
	assert.equal(Object.getPrototypeOf(copy), Object.prototype);

	items[0].n = 2;
	assert.deepEqual(structuredClone(copy), { a: [{ category: 'a', n: 1 }] });
});

for (const nested of [false, true]) {
	const label = nested ? 'inside a state proxy' : 'at the root';

	function snapshot_null_prototype(properties: Record<string, any>, no_tojson = false): any {
		const object = Object.assign(Object.create(null), properties);

		return nested
			? (snapshot(proxy({ object }), false, no_tojson) as any).object
			: snapshot(proxy(object), false, no_tojson);
	}

	test(`null-prototype object with toJSON ${label}`, () => {
		const cart = {
			items: proxy([{ id: 1 }]),
			toJSON(this: { items: Array<{ id: number }> }) {
				return this.items.map((item) => item.id);
			}
		};

		assert.deepEqual(snapshot_null_prototype(cart), [1]);

		// `$inspect` opts out of `toJSON`
		const warnings = capture_warnings();
		const copy = snapshot_null_prototype(cart, true);
		assert.equal(warnings().length, 1);
		assert.deepEqual(copy.items, [{ id: 1 }]);
		assert.equal(copy.toJSON, cart.toJSON);
	});

	test(`null-prototype object detaches Map and Set entries ${label}`, () => {
		const row = { n: 1 };
		const copy = snapshot_null_prototype({ map: new Map([['x', row]]), set: new Set([row]) });

		row.n = 2;
		assert.deepEqual(copy.map.get('x'), { n: 1 });
		assert.deepEqual([...copy.set], [{ n: 1 }]);
	});

	test(`null-prototype object keeps enumerable array properties ${label}`, () => {
		const one = [...'one two one'.matchAll(/\w+/g)].filter((match) => match[0] === 'one');
		const copy = snapshot_null_prototype({ one });

		assert.equal(copy.one[1][0], 'one');
		assert.equal(copy.one[1].index, 8);
		assert.equal(copy.one[1].input, 'one two one');
	});

	test(`null-prototype object keeps enumerable properties of proxied arrays ${label}`, () => {
		const matches = proxy([...'one two one'.matchAll(/(?<word>\w+)/g)]);
		const one = matches.filter((match) => match[0] === 'one');
		const extra = proxy(['a', , 'b']);
		Object.defineProperty(extra, '__proto__', {
			value: { n: 1 },
			writable: true,
			enumerable: true,
			configurable: true
		});

		const warnings = capture_warnings();
		const copy = snapshot_null_prototype({ one, extra });

		assert.deepEqual(warnings(), []);
		assert.equal(copy.one[1][0], 'one');
		assert.equal(copy.one[1].index, 8);
		assert.equal(copy.one[1].input, 'one two one');
		assert.equal(copy.one[1].groups.word, 'one');
		assert.deepEqual(Object.keys(copy.extra), ['0', '2', '__proto__']);
		assert.equal(Object.getPrototypeOf(copy.extra), Array.prototype);
		structuredClone(copy);
	});

	test(`null-prototype object detaches proxied Map and Set entries ${label}`, () => {
		const row = proxy({ n: 1 });
		const date = new Date(0);
		const map: Map<any, any> = new Map<any, any>([
			['x', row],
			[row, 'x'],
			[date, 'date']
		]);
		const set: Set<any> = new Set([row]);
		map.set('map', map);
		set.add(set);

		const warnings = capture_warnings();
		const copy = snapshot_null_prototype({
			map,
			set,
			row,
			date,
			reactive_map: new SvelteMap([['x', row]]),
			reactive_set: new SvelteSet([row])
		});

		row.n = 2;
		assert.deepEqual(warnings(), []);
		assert.deepEqual(copy.row, { n: 1 });
		assert.equal(copy.map.get('x'), copy.row);
		assert.equal(copy.map.get(copy.row), 'x');
		assert.equal(copy.map.get(copy.date), 'date');
		assert.equal(copy.map.get('map'), copy.map);
		assert.ok(copy.set.has(copy.row));
		assert.ok(copy.set.has(copy.set));
		assert.equal(Object.getPrototypeOf(copy.reactive_map), Map.prototype);
		assert.equal(copy.reactive_map.get('x'), copy.row);
		assert.equal(Object.getPrototypeOf(copy.reactive_set), Set.prototype);
		assert.ok(copy.reactive_set.has(copy.row));
		structuredClone(copy);
	});

	test(`null-prototype object warns about uncloneable Map and Set entries ${label}`, () => {
		const fn = () => {};
		const target = new EventTarget();

		const warnings = capture_warnings();
		const copy = snapshot_null_prototype({ map: new Map([[fn, target]]), set: new Set([fn]) });

		assert.equal(copy.map.get(fn), target);
		assert.ok(copy.set.has(fn));

		const path = nested ? '<value>.object' : '<value>';
		const [warning] = warnings();
		assert.include(
			warning,
			`- ${path}.map.entries()[0][0]\n- ${path}.map.entries()[0][1]\n- ${path}.set.values()[0]\n`
		);
	});

	test(`null-prototype object with a throwing getter ${label}`, () => {
		const row = {
			raw: '{',
			get parsed() {
				return JSON.parse(this.raw);
			}
		};

		// a proxied row makes `structuredClone` fail before it reaches the getter
		for (const rows of [[row], proxy([row])]) {
			const dictionary = Object.assign(Object.create(null), { rows });

			const warnings = capture_warnings();
			const copy: any = nested
				? snapshot({ dictionary, rows: [1] }).dictionary
				: snapshot(dictionary);

			assert.equal(warnings().length, 1);
			assert.equal(copy, dictionary);
		}
	});
}

test('null-prototype object preserves cycles and aliases', () => {
	for (const extra of [{}, { state: proxy({ n: 1 }) }]) {
		const object = Object.assign(Object.create(null), extra);
		object.self = object;
		const copy = snapshot({ a: object, b: object }) as any;

		assert.notEqual(copy.a, object);
		assert.equal(copy.a.self, copy.a);
		assert.equal(copy.a, copy.b);
	}
});

test('failed null-prototype snapshot does not leave partial copies behind', () => {
	const shared = proxy({ n: 1 });
	const dictionary = Object.assign(Object.create(null), { shared, child: { shared } });
	Object.defineProperty(dictionary.child, 'broken', {
		enumerable: true,
		get() {
			throw new Error('nope');
		}
	});
	const child = dictionary.child;

	const warnings = capture_warnings();
	const copy = snapshot({ dictionary, shared }) as any;

	assert.equal(warnings().length, 1);
	assert.equal(copy.dictionary, dictionary);
	assert.equal(copy.dictionary.child, child);
	assert.deepEqual(copy.shared, { n: 1 });
	assert.notEqual(copy.shared, shared);
});

test('null-prototype object is detached from rows that were already visited', () => {
	const item = proxy({ n: 1 });
	const rows = proxy([{ id: 'a', selected: new Set([item]) }]);
	const by_id = Object.assign(Object.create(null), { a: [rows[0]] });

	for (const value of [
		{ rows, by_id },
		{ by_id, rows }
	]) {
		item.n = 1;

		const warnings = capture_warnings();
		const copy = snapshot(value);

		item.n = 2;
		assert.deepEqual(warnings(), []);
		assert.deepEqual([...copy.by_id.a[0].selected], [{ n: 1 }]);
		structuredClone(copy.by_id);
	}
});

test('null-prototype object keeps array properties of matches that were already visited', () => {
	const matches = proxy([...'one two one'.matchAll(/\w+/g)]);
	const grouped = Object.assign(Object.create(null), {
		one: matches.filter((match) => match[0] === 'one')
	});

	assert.equal(snapshot({ matches, grouped }).grouped.one[1].index, 8);
	assert.equal(snapshot({ grouped, matches }).grouped.one[1].index, 8);
});

test('null-prototype object uses nested toJSON methods with and without proxies', () => {
	class Product {
		name = 'apple';

		toJSON() {
			return { name: this.name.toUpperCase() };
		}
	}

	const rows = [{ product: new Product() }];

	for (const a of [rows, proxy(rows)]) {
		const grouped = Object.assign(Object.create(null), { a });

		assert.deepEqual(snapshot(grouped), { a: [{ product: { name: 'APPLE' } }] });

		// `$inspect` opts out of `toJSON`
		assert.deepEqual(snapshot(grouped, false, true), { a: [{ product: { name: 'apple' } }] });
	}
});

test('null-prototype object preserves the types of Map and Set entries', () => {
	const a = new URL('https://svelte.dev/docs');
	const b = new URL('https://svelte.dev/docs');
	const link = { url: a };

	for (const extra of [{}, { state: proxy({ n: 1 }) }]) {
		const object = Object.assign(Object.create(null), {
			// `toJSON` applies here, but must not affect the same objects inside `map` and `set`
			link,
			map: new Map<any, any>([
				[a, 'a'],
				[b, 'b'],
				['link', link]
			]),
			set: new Set([a, b]),
			...extra
		});

		const warnings = capture_warnings();
		const copy = snapshot(object) as any;

		assert.equal(warnings().length, 1);
		assert.deepEqual(copy.link, { url: a.href });
		assert.equal(copy.map.get(a), 'a');
		assert.equal(copy.map.get(b), 'b');
		assert.notEqual(copy.map.get('link'), link);
		assert.equal(copy.map.get('link').url, a);
		assert.deepEqual([...copy.set], [a, b]);
	}
});

test('null-prototype object does not collect paths when warnings are skipped', () => {
	const jobs = proxy([{ signal: new EventTarget(), callback: () => {} }]);
	const grouped = Object.assign(Object.create(null), { pending: jobs });

	const collected: string[] = [];
	const push = Array.prototype.push;

	Array.prototype.push = function (...items) {
		for (const item of items) {
			if (typeof item === 'string') collected[collected.length] = item;
		}

		return push.apply(this, items);
	};

	try {
		snapshot(grouped, true, true);
	} finally {
		Array.prototype.push = push;
	}

	assert.deepEqual(collected, []);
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
