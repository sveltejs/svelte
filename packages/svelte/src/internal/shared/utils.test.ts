import { assert, test } from 'vitest';
import { exclude_from_object, to_array } from './utils';

test('exclude_from_object copies __proto__ as an own data property', () => {
	const source = JSON.parse('{"secret":"excluded","__proto__":{"secret":"inherited"}}');
	const result = exclude_from_object(source, ['secret']);

	assert.equal(Object.getPrototypeOf(result), Object.prototype);
	assert.isFalse('secret' in result);
	assert.deepEqual(Object.getOwnPropertyDescriptor(result, '__proto__'), {
		value: source.__proto__,
		writable: true,
		enumerable: true,
		configurable: true
	});
});

test('exclude_from_object can exclude __proto__', () => {
	const source = JSON.parse('{"__proto__":{"secret":"inherited"},"kept":1}');
	const result = exclude_from_object(source, ['__proto__']);

	assert.equal(Object.getPrototypeOf(result), Object.prototype);
	assert.isFalse(Object.hasOwn(result, '__proto__'));
	assert.deepEqual(result, { kept: 1 });
});

test('exclude_from_object copies only included own enumerable strings and symbols', () => {
	const kept = Symbol('kept');
	const excluded = Symbol('excluded');
	const hidden = Symbol('hidden');
	let reads = 0;
	const source = {
		__proto__: { inherited: true },
		get value() {
			reads += 1;
			return 1;
		},
		excluded: 2,
		[kept]: 3,
		[excluded]: 4
	};
	Object.defineProperty(source, 'hidden', { value: 5 });
	Object.defineProperty(source, hidden, { value: 6 });

	const result = exclude_from_object(source, ['excluded', excluded]);

	assert.equal(Object.getPrototypeOf(result), Object.prototype);
	assert.deepEqual(Reflect.ownKeys(result), ['value', kept]);
	assert.deepEqual(result, { value: 1, [kept]: 3 });
	assert.equal(reads, 1);
	for (const key of ['value', kept]) {
		assert.deepEqual(Object.getOwnPropertyDescriptor(result, key), {
			value: result[key],
			writable: true,
			enumerable: true,
			configurable: true
		});
	}
});

test('to_array returns arrays unchanged', () => {
	const array = [1, 2, 3];
	assert.equal(to_array(array, 1), array);
});

test('to_array reads at most n values from iterables', () => {
	assert.deepEqual(to_array(new Set([1, 2, 3]), 2), [1, 2]);
});

test('to_array reads at most n values from array-likes', () => {
	assert.deepEqual(to_array({ 0: 'a', 1: 'b', length: 1000 }, 1), ['a']);
	assert.deepEqual(to_array({ 0: 'a', length: 1 }, 3), ['a']);
	assert.deepEqual(to_array({ 0: 'a' } as any, 1), []);
});

test('to_array converts array-likes fully when n is unspecified', () => {
	assert.deepEqual(to_array({ 0: 'a', 1: 'b', length: 2 }), ['a', 'b']);
});
