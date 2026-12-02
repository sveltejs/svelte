import { afterEach, assert, it, vi } from 'vitest';
import { flushSync, untrack } from '../../src/index-client';
import { flushSync as flush_sync } from '../../src/internal/client/reactivity/batch';
import { derived } from '../../src/internal/client/reactivity/deriveds';
import { effect_root, render_effect } from '../../src/internal/client/reactivity/effects';
import { get } from '../../src/internal/client/runtime';

const message = (context: string) =>
	`Using \`flushSync\` inside ${context} is strongly discouraged, and may be disallowed in a future Svelte version`;

afterEach(() => vi.restoreAllMocks());

it('warns for a derived without an owning effect', () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const value = derived(() => flushSync(() => 42));

	assert.equal(get(value), 42);
	assert.equal(warn.mock.calls.length, 1);
	assert.include(warn.mock.calls[0][0], message('a derived'));
});

it('warns once per public call, including inside untrack', () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	let calls = 0;
	const destroy = effect_root(() => {
		render_effect(() => {
			assert.equal(
				untrack(() => flushSync(() => ++calls)),
				1
			);
		});
	});

	destroy();
	assert.equal(calls, 1);
	assert.equal(warn.mock.calls.length, 1);
	assert.include(warn.mock.calls[0][0], message('an effect'));
});

it('does not warn for imperative calls or internal flushes', () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const destroy = effect_root(() => {
		render_effect(() => flush_sync());
	});

	destroy();
	assert.equal(
		flushSync(() => 42),
		42
	);
	flushSync();
	const error = new Error('callback');
	assert.throws(
		() =>
			flushSync(() => {
				throw error;
			}),
		'callback'
	);
	assert.deepEqual(warn.mock.calls, []);
});
