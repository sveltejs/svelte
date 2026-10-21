import { eager_effect, render_effect, effect_root } from '../internal/client/reactivity/effects.js';
import { flushSync } from '../index-client.js';
import { SvelteURL } from './url.js';
import { assert, test } from 'vitest';

test('url.hash', () => {
	const url = new SvelteURL('https://svelte.dev');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(url.hash);
		});
	});

	flushSync(() => {
		url.hash = 'abc';
	});

	flushSync(() => {
		url.href = 'https://svelte.dev/a/b/c#def';
	});

	flushSync(() => {
		// does not affect hash
		url.pathname = 'e/f';
	});

	assert.deepEqual(log, ['', '#abc', '#def']);

	cleanup();
});

test('url.href', () => {
	const url = new SvelteURL('https://svelte.dev?foo=bar&t=123');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(url.href);
		});
	});

	flushSync(() => {
		url.search = '?q=kit&foo=baz';
	});

	flushSync(() => {
		// changes from searchParams should be synced to URL instance as well
		url.searchParams.append('foo', 'qux');
	});

	flushSync(() => {
		url.searchParams.delete('foo');
	});

	flushSync(() => {
		url.searchParams.set('love', 'svelte5');
	});

	assert.deepEqual(log, [
		'https://svelte.dev/?foo=bar&t=123',
		'https://svelte.dev/?q=kit&foo=baz',
		'https://svelte.dev/?q=kit&foo=baz&foo=qux',
		'https://svelte.dev/?q=kit',
		'https://svelte.dev/?q=kit&love=svelte5'
	]);

	cleanup();
});

test('url.searchParams', () => {
	const url = new SvelteURL('https://svelte.dev?foo=bar&t=123');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push('search: ' + url.search);
		});
		render_effect(() => {
			log.push('foo: ' + url.searchParams.get('foo'));
		});
		render_effect(() => {
			log.push('q: ' + url.searchParams.has('q'));
		});
	});

	flushSync(() => {
		url.search = '?q=kit&foo=baz';
	});

	flushSync(() => {
		url.searchParams.append('foo', 'qux');
	});

	flushSync(() => {
		url.searchParams.delete('foo');
	});

	assert.deepEqual(log, [
		'search: ?foo=bar&t=123',
		'foo: bar',
		'q: false',
		'search: ?q=kit&foo=baz',
		'foo: baz',
		'q: true',
		'search: ?q=kit&foo=baz&foo=qux',
		'foo: baz',
		'q: true',
		'search: ?q=kit',
		'foo: null',
		'q: true'
	]);

	cleanup();
});

test('url.searchParams writes do not create a reactive dependency', () => {
	const url = new SvelteURL('https://svelte.dev');
	let runs = 0;

	const cleanup = effect_root(() => {
		render_effect(() => {
			runs += 1;
			url.searchParams.set('foo', 'bar');
		});
	});

	flushSync();

	assert.equal(runs, 1);

	cleanup();
});

test('url.searchParams.set updates url when duplicate values collapse to the same joined string', () => {
	const url = new SvelteURL('https://svelte.dev?a=ab&a=c');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(url.href);
		});
	});

	flushSync(() => {
		url.searchParams.set('a', 'abc');
	});

	assert.deepEqual(log, ['https://svelte.dev/?a=ab&a=c', 'https://svelte.dev/?a=abc']);

	cleanup();
});

test('url.search normalizes value', () => {
	const url = new SvelteURL('https://svelte.dev');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(url.search);
		});
	});

	flushSync(() => {
		// setting without ? prefix — URL normalizes to "?foo=bar"
		url.search = 'foo=bar';
	});

	flushSync(() => {
		url.search = '?baz=qux';
	});

	flushSync(() => {
		// lone "?" is normalized to ""
		url.search = '?';
	});

	assert.deepEqual(log, ['', '?foo=bar', '?baz=qux', '']);

	cleanup();
});

for (const field of ['hash', 'search', 'searchParams'] as const) {
	test(`opaque pathname stays synchronized after clearing ${field}`, () => {
		const input = 'data:text/plain,hello   ?x=1#fragment';
		const url = new SvelteURL(input);
		const expected = new URL(input);
		const initial_pathname = expected.pathname;
		const log: string[] = [];
		const cleanup = effect_root(() => {
			render_effect(() => {
				log.push(url.pathname);
			});
		});

		try {
			flushSync(() => {
				if (field === 'hash') {
					url.search = expected.search = '';
				} else {
					url.hash = expected.hash = '';
				}
			});
			assert.equal(url.pathname, expected.pathname);
			assert.deepEqual(log, [initial_pathname]);

			flushSync(() => {
				if (field === 'searchParams') {
					url.searchParams.delete('x');
					expected.searchParams.delete('x');
				} else {
					url[field] = expected[field] = '';
				}
			});
			assert.equal(url.pathname, expected.pathname);
			assert.equal(url.href, expected.href);
			assert.equal(url.toString(), expected.toString());
			assert.equal(url.toJSON(), expected.toJSON());
			assert.deepEqual(
				log,
				initial_pathname === expected.pathname
					? [initial_pathname]
					: [initial_pathname, expected.pathname]
			);
		} finally {
			cleanup();
		}
	});
}

test('SvelteURL instanceof URL', () => {
	assert.ok(new SvelteURL('https://svelte.dev') instanceof URL);
});

test('url.searchParams subscribers are not notified by changes that leave the search string untouched', () => {
	const url = new SvelteURL('https://svelte.dev/a?foo=bar');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(url.searchParams.toString());
		});
	});

	flushSync(() => {
		// does not affect the search string
		url.pathname = '/b';
	});

	flushSync(() => {
		// neither does this
		url.href = 'https://svelte.dev/c?foo=bar#hash';
	});

	flushSync(() => {
		// but this does
		url.search = '?foo=baz';
	});

	assert.deepEqual(log, ['foo=bar', 'foo=baz']);

	cleanup();
});

test('url.searchParams.size is not notified by unrelated href changes', () => {
	const url = new SvelteURL('https://svelte.dev/?foo=bar');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(url.searchParams.size);
		});
	});

	flushSync(() => {
		url.href = 'https://svelte.dev/other?foo=bar';
	});

	flushSync(() => {
		url.searchParams.append('baz', 'qux');
	});

	assert.deepEqual(log, [1, 2]);

	cleanup();
});

test('url.searchParams.forEach re-runs when the search string changes via the URL', () => {
	const url = new SvelteURL('https://svelte.dev/?foo=1');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			const entries: string[] = [];
			url.searchParams.forEach((value, key) => entries.push(`${key}=${value}`));
			log.push(entries.join('&'));
		});
	});

	flushSync(() => {
		url.href = 'https://svelte.dev/?bar=2';
	});

	assert.deepEqual(log, ['foo=1', 'bar=2']);

	cleanup();
});

test('url.port is updated when the protocol change clears the port', () => {
	const url = new SvelteURL('http://example.com:443/');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(url.port);
		});
	});

	flushSync(() => {
		// 443 is the default port for https, so it gets stripped
		url.protocol = 'https:';
	});

	assert.equal(url.port, '');
	assert.equal(url.href, 'https://example.com/');
	assert.deepEqual(log, ['443', '']);

	cleanup();
});

test('url.href is updated when the fragment becomes empty but present', () => {
	const url = new SvelteURL('https://svelte.dev/a');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(url.href);
		});
	});

	flushSync(() => {
		// `hash` is '' both before and after, but the serialized URL gains a trailing '#'
		url.hash = '#';
	});

	assert.equal(url.hash, '');
	assert.deepEqual(log, ['https://svelte.dev/a', 'https://svelte.dev/a#']);

	flushSync(() => {
		url.hash = '';
	});

	assert.deepEqual(log, ['https://svelte.dev/a', 'https://svelte.dev/a#', 'https://svelte.dev/a']);

	cleanup();
});

test('url.href is updated when the query becomes empty but present', () => {
	const url = new SvelteURL('https://svelte.dev/a');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(url.href);
		});
	});

	flushSync(() => {
		// `search` is '' both before and after, but the serialized URL gains a trailing '?'
		url.search = '?';
	});

	assert.equal(url.search, '');
	assert.deepEqual(log, ['https://svelte.dev/a', 'https://svelte.dev/a?']);

	flushSync(() => {
		// re-serializing the (empty) params drops the dangling '?'
		url.searchParams.sort();
	});

	assert.equal(url.href, 'https://svelte.dev/a');
	assert.deepEqual(log, ['https://svelte.dev/a', 'https://svelte.dev/a?', 'https://svelte.dev/a']);

	cleanup();
});

test('url.href is updated when assigning an href that only differs by an empty query or fragment', () => {
	const url = new SvelteURL('https://svelte.dev/a');
	const log: any = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(url.toString());
		});
	});

	flushSync(() => {
		url.href = 'https://svelte.dev/a?#';
	});

	assert.equal(url.search, '');
	assert.equal(url.hash, '');
	assert.deepEqual(log, ['https://svelte.dev/a', 'https://svelte.dev/a?#']);

	cleanup();
});

test('url.href does not re-run on no-op writes after other setters changed the url', () => {
	const url = new SvelteURL('https://svelte.dev/a');
	const log: string[] = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(url.href);
		});
	});

	flushSync(() => {
		url.pathname = '/b';
	});

	flushSync(() => {
		url.hash = '';
	});

	flushSync(() => {
		url.search = '';
	});

	flushSync(() => {
		url.href = 'https://svelte.dev/b';
	});

	flushSync(() => {
		url.searchParams.sort();
	});

	assert.deepEqual(log, ['https://svelte.dev/a', 'https://svelte.dev/b']);

	cleanup();
});

test('url.href follows every setter', () => {
	const url = new SvelteURL('https://user:pass@svelte.dev:8080/a?b=c#d');
	const log: string[] = [];

	const cleanup = effect_root(() => {
		render_effect(() => {
			log.push(url.href);
		});
	});

	for (const [key, value] of [
		['protocol', 'http:'],
		['username', 'me'],
		['password', 'secret'],
		['hostname', 'example.com'],
		['port', '81'],
		['host', 'other.dev:82'],
		['pathname', '/x'],
		['search', '?y=z'],
		['hash', '#w']
	] as const) {
		flushSync(() => {
			url[key] = value;
		});

		assert.equal(log.at(-1), url.href);
	}

	assert.equal(log.length, 10);

	cleanup();
});

test('eager effects reading url.href fire once per update', () => {
	const url = new SvelteURL('https://svelte.dev/a');
	const log: string[] = [];

	const cleanup = effect_root(() => {
		eager_effect(() => {
			log.push(url.href);
		});
	});

	url.hash = '#foo';
	url.search = '?a=1';
	url.searchParams.append('b', '2');

	assert.deepEqual(log, [
		'https://svelte.dev/a',
		'https://svelte.dev/a#foo',
		'https://svelte.dev/a?a=1#foo',
		'https://svelte.dev/a?a=1&b=2#foo'
	]);

	cleanup();
});
