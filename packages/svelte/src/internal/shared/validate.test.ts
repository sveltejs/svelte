import { assert, test } from 'vitest';
import { validate_snippet } from './validate.js';

test.each(['call', 'apply', 'bind'] as const)('rejects Function.prototype.%s', (method) => {
	assert.throws(() => validate_snippet(Function.prototype[method]), /invalid_snippet\n/);
});

test.each([false, 0, 'snippet', {}])('rejects non-function snippet %j', (value) => {
	assert.throws(() => validate_snippet(value), /invalid_snippet\n/);
});

test.each([null, undefined])('rejects non-optional nullish snippet %s', (value) => {
	assert.throws(() => validate_snippet(value), /invalid_snippet_nullish\n/);
});

test.each([null, undefined])('preserves optional nullish snippet %s', (value) => {
	assert.strictEqual(validate_snippet(value, true), value);
});

test('preserves ordinary, bound, and proxied snippets', () => {
	const snippet = () => {};

	for (const fn of [snippet, snippet.bind(undefined), new Proxy(snippet, {})]) {
		assert.strictEqual(validate_snippet(fn), fn);
	}
});
