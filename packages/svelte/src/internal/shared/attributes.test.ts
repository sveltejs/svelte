import { assert, describe, test, vi } from 'vitest';
import { clsx } from './attributes.js';
import { attributes } from '../server/index.js';

describe('class overrides', () => {
	test('removes whole tokens, including every duplicate, across nested arrays', () => {
		assert.equal(
			clsx(['foo foo-bar bar foo', [{ 'foo bar': false }], 'bar', { foo: true }]),
			'foo-bar bar foo'
		);
	});

	test('only explicit false removes earlier classes', () => {
		assert.equal(
			clsx(['foo bar baz', { foo: undefined, bar: null, baz: 0 }, false, null, 0]),
			'foo bar baz'
		);
		assert.equal(clsx([{ foo: false }, 'foo', { foo: false }, 'foo']), 'foo');
	});

	test('preserves duplicates and whitespace when adding classes', () => {
		assert.equal(clsx([' foo\tfoo ', ['bar', 12], { ' baz ': true }]), ' foo\tfoo  bar 12  baz ');
	});

	test('removes only one separator adjacent to each removed token', () => {
		assert.equal(clsx(['foo  bar\tbaz', { bar: false }]), 'foo  baz');
		assert.equal(clsx(['foo  bar', { bar: false }]), 'foo ');
		assert.equal(
			clsx(['foo\tbar\nbaz\rbop\ffoo\vbar\u00a0baz\ufeffend', { 'foo bar baz bop': false }]),
			'end'
		);
		assert.equal(clsx(['foo\u2003bar', { foo: false }]), 'foo\u2003bar');
		assert.equal(clsx(['foo', { foo: false }, 'bar']), 'bar');
	});

	test('skips removed parts when removing the last class and appending again', () => {
		assert.equal(clsx(['a b c d', { 'b d c': false }, 'b']), 'a b');
		assert.equal(clsx(['a b\t', { 'b a': false }, 'c']), 'c');
	});

	test('handles class names that are object prototype properties', () => {
		assert.equal(
			clsx(['__proto__ constructor toString foo', { '__proto__ constructor toString': false }]),
			'foo'
		);
	});

	test('preserves historical top-level falsy values', () => {
		assert.equal(clsx(false), false);
		assert.equal(clsx(0), 0);
		assert.equal(clsx(null), '');
		assert.equal(clsx(undefined), '');
	});

	test('does not repeatedly scan a long class string for absent removal tokens', () => {
		const classname = 'a'.repeat(20_000);
		const repeated = 'missing '.repeat(20_000);
		const distinct = Array.from({ length: 20_000 }, (_, i) => `missing-${i}`).join(' ');
		const index_of = String.prototype.indexOf;
		let scanned = 0;

		// Measure the amount of string searching rather than wall-clock time, so
		// this regression is deterministic even on slow or heavily loaded runners.
		const spy = vi.spyOn(String.prototype, 'indexOf').mockImplementation(function (
			this: string,
			search,
			position
		) {
			if (this === classname) scanned += this.length;
			return index_of.call(this, search, position);
		});

		let result;
		try {
			result = attributes({ class: [classname, { [repeated]: false }, [{ [distinct]: false }]] });
		} finally {
			spy.mockRestore();
		}

		assert.equal(result, ` class="${classname}"`);
		assert.isAtMost(scanned, 10 * (classname.length + repeated.length + distinct.length));
	});

	test('removes many existing duplicates and allows later re-additions during SSR', () => {
		assert.equal(
			attributes({ class: ['foo '.repeat(20_000) + 'bar', { foo: false }, 'foo'] }),
			' class="bar foo"'
		);
		assert.equal(attributes({ class: ['foo bar', { 'foo bar': false }] }), '');
	});
});
