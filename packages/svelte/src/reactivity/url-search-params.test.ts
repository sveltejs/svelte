import { render_effect, effect_root } from '../internal/client/reactivity/effects.js';
import { flushSync } from '../index-client.js';
import { assert, test } from 'vitest';
import { SvelteURLSearchParams } from './url-search-params';

test('new URLSearchParams', () => {
	const params = new SvelteURLSearchParams('a=b');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(params.toString());
		});
	});

	flushSync(() => {
		params.set('a', 'c');
	});

	flushSync(() => {
		// nothing should happen here
		params.set('a', 'c');
	});

	assert.deepEqual(log, ['a=b', 'a=c']);

	cleanup();
});

test('URLSearchParams.set', () => {
	const params = new SvelteURLSearchParams();
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(params.toString());
		});
	});

	flushSync(() => {
		params.set('a', 'b');
	});

	flushSync(() => {
		params.set('a', 'c');
	});

	flushSync(() => {
		// nothing should happen here
		params.set('a', 'c');
	});

	assert.deepEqual(log, ['', 'a=b', 'a=c']);

	cleanup();
});

test('URLSearchParams.set updates when duplicate values collapse to the same joined string', () => {
	const params = new SvelteURLSearchParams('a=ab&a=c');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(params.toString());
		});
	});

	flushSync(() => {
		params.set('a', 'abc');
	});

	assert.deepEqual(log, ['a=ab&a=c', 'a=abc']);

	cleanup();
});

test('URLSearchParams.set updates when duplicate values collapse to the same comma-joined string', () => {
	const params = new SvelteURLSearchParams('a=a&a=b');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(params.toString());
		});
	});

	flushSync(() => {
		params.set('a', 'a,b');
	});

	assert.deepEqual(log, ['a=a&a=b', 'a=a%2Cb']);

	cleanup();
});

test('URLSearchParams.append', () => {
	const params = new SvelteURLSearchParams();
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(params.toString());
		});
	});

	flushSync(() => {
		params.append('a', 'b');
	});

	flushSync(() => {
		// nothing should happen here
		params.set('a', 'b');
	});

	flushSync(() => {
		params.append('a', 'c');
	});

	assert.deepEqual(log, ['', 'a=b', 'a=b&a=c']);

	cleanup();
});

test('URLSearchParams.delete', () => {
	const params = new SvelteURLSearchParams('a=b&c=d');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(params.toString());
		});
	});

	flushSync(() => {
		params.delete('a');
	});

	flushSync(() => {
		// nothing should happen here
		params.delete('a');
	});

	flushSync(() => {
		params.set('a', 'b');
	});

	assert.deepEqual(log, ['a=b&c=d', 'c=d', 'c=d&a=b']);

	cleanup();
});

test('URLSearchParams.get', () => {
	const params = new SvelteURLSearchParams('a=b&c=d');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(params.get('a'));
		});
		render_effect(() => {
			log.push(params.get('c'));
		});
		render_effect(() => {
			log.push(params.get('e'));
		});
	});

	flushSync(() => {
		params.set('a', 'b');
	});

	flushSync(() => {
		params.set('a', 'new-b');
	});

	flushSync(() => {
		params.delete('a');
	});

	assert.deepEqual(log, ['b', 'd', null, 'new-b', 'd', null, null, 'd', null]);

	cleanup();
});

test('URLSearchParams.getAll', () => {
	const params = new SvelteURLSearchParams('a=b&c=d');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(params.getAll('a'));
		});
		render_effect(() => {
			log.push(params.getAll('q'));
		});
	});

	flushSync(() => {
		params.append('a', 'b1');
	});

	flushSync(() => {
		params.append('q', 'z');
	});

	assert.deepEqual(log, [
		// initial
		['b'],
		[],
		// first flush
		['b', 'b1'],
		[],
		// second flush
		['b', 'b1'],
		['z']
	]);

	cleanup();
});

test('URLSearchParams.toString', () => {
	const params = new SvelteURLSearchParams();
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(params.toString());
		});
	});

	flushSync(() => {
		params.set('a', 'b');
	});

	flushSync(() => {
		params.append('a', 'c');
	});

	assert.deepEqual(log, ['', 'a=b', 'a=b&a=c']);

	cleanup();
});

test('SvelteURLSearchParams instanceof URLSearchParams', () => {
	assert.ok(new SvelteURLSearchParams() instanceof URLSearchParams);
});

test('params.forEach is reactive', () => {
	const params = new SvelteURLSearchParams('foo=1');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			const entries: string[] = [];
			params.forEach((value, key) => entries.push(`${key}=${value}`));
			log.push(entries.join('&'));
		});
	});

	flushSync(() => {
		params.set('foo', '2');
	});

	assert.deepEqual(log, ['foo=1', 'foo=2']);

	cleanup();
});

test('sort only notifies readers when the order changes', () => {
	const params = new SvelteURLSearchParams('a=1&b=2');
	const log: string[] = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(params.toString());
		});
	});

	flushSync(() => {
		// already sorted — should be a no-op
		params.sort();
	});
	assert.deepEqual(log, ['a=1&b=2']);

	flushSync(() => {
		params.append('a', '0');
	});
	assert.deepEqual(log, ['a=1&b=2', 'a=1&b=2&a=0']);

	flushSync(() => {
		params.sort();
	});
	assert.deepEqual(log, ['a=1&b=2', 'a=1&b=2&a=0', 'a=1&a=0&b=2']);

	flushSync(() => {
		// sorted again — should be a no-op
		params.sort();
	});
	assert.deepEqual(log, ['a=1&b=2', 'a=1&b=2&a=0', 'a=1&a=0&b=2']);

	cleanup();
});
