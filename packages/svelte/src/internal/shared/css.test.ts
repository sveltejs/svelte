import { assert, test } from 'vitest';
import { css_match } from './css.js';

test('presence exposes no value and only excludes nullish props', () => {
	for (const value of ['private', '', 0, false, {}, true]) {
		assert.equal(css_match(value, null, null, false), '');
	}
	for (const value of [null, undefined]) {
		assert.equal(css_match(value, null, null, false), null);
	}
});

test('CSS attribute predicates return only markers', () => {
	for (const [value, matcher, expected] of [
		['foo', '=', 'foo'],
		['foo bar', '~=', 'bar'],
		['en-US', '|=', 'en'],
		['secret', '^=', 'sec'],
		['secret', '$=', 'ret'],
		['secret', '*=', 'cre'],
		['', '=', ''],
		[false, '=', 'false'],
		[0, '=', '0'],
		['foo', '=', '\\66 oo'],
		['a"b', '=', 'a\\"b']
	]) {
		assert.equal(css_match(value, matcher as string, expected as string, false), '');
	}
	for (const matcher of ['~=', '^=', '$=', '*=']) {
		assert.equal(css_match('anything', matcher, '', false), null);
	}
	assert.equal(css_match('foo bar', '~=', 'foo bar', false), null);
	assert.equal(css_match('foo\u00a0bar', '~=', 'bar', false), null);
	assert.equal(css_match('enough', '|=', 'en', false), null);
	assert.equal(css_match(null, '=', 'null', false), null);
	assert.equal(css_match('SECRET', '=', 'secret', false), null);
	assert.equal(css_match('SECRET', '=', 'secret', true), '');
	assert.equal(css_match('Ä', '=', 'ä', true), null);
});
