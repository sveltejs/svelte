// @vitest-environment jsdom

import { test, expect } from 'vitest';
import { Renderer, SSRState } from './renderer.js';
import { EVENT_CAPTURE_SCRIPT, EVENT_CAPTURE_SCRIPT_SHA256 } from './event-capture.js';
import { sha256 } from './crypto.js';
import { event_capture } from './index.js';
import { init_operations } from '../client/dom/operations.js';
import { set_hydrating } from '../client/dom/hydration.js';
import { replay_events } from '../client/dom/elements/events.js';
import { asClassComponent } from '../../legacy/legacy-server.js';

test('EVENT_CAPTURE_SCRIPT_SHA256 matches the hashed script body', async () => {
	// Drift guard: if you change EVENT_CAPTURE_SCRIPT, recompute the hash.
	expect(`sha256-${await sha256(EVENT_CAPTURE_SCRIPT)}`).toBe(EVENT_CAPTURE_SCRIPT_SHA256);
});

test('event_capture returns inline attribute when csp is not enabled', () => {
	const renderer = new Renderer(new SSRState('sync'));
	expect(event_capture(renderer, 'onload')).toBe(' onload="this.__e=event"');
	expect(renderer.global.needs_event_replay_script).toBe(false);
});

test('event_capture returns a marker and arms the head script under csp.hash', () => {
	const renderer = new Renderer(new SSRState('sync', '', { hash: true }));
	expect(event_capture(renderer, 'onload')).toBe(' data-svelte-onload=""');
	expect(event_capture(renderer, 'onerror')).toBe(' data-svelte-onerror=""');
	expect(renderer.global.needs_event_replay_script).toBe(true);
});

test('event_capture returns a marker and arms the head script under csp.nonce', () => {
	const renderer = new Renderer(new SSRState('sync', '', { nonce: 'abc' }));
	expect(event_capture(renderer, 'onload')).toBe(' data-svelte-onload=""');
	expect(renderer.global.needs_event_replay_script).toBe(true);
});

test('head script only captures events the element is marked for', () => {
	(0, eval)(EVENT_CAPTURE_SCRIPT);
	expect('r' in window).toBe(false);

	document.body.innerHTML = '<img data-svelte-onload><img data-svelte-onerror><img>';
	const [a, b, c] = document.querySelectorAll<HTMLElement & { __e?: Event }>('img');

	a.dispatchEvent(new Event('error'));
	b.dispatchEvent(new Event('load'));
	c.dispatchEvent(new Event('load'));
	expect([a.__e, b.__e, c.__e]).toEqual([undefined, undefined, undefined]);

	const load = new Event('load');
	const error = new Event('error');
	a.dispatchEvent(load);
	b.dispatchEvent(error);
	expect(a.__e).toBe(load);
	expect(b.__e).toBe(error);
});

test('head script does not capture events again once they are replayed', async () => {
	(0, eval)(EVENT_CAPTURE_SCRIPT);
	init_operations();

	document.body.innerHTML = '<img data-svelte-onload data-svelte-onerror>';
	const [img] = document.querySelectorAll<HTMLElement & { __e?: Event }>('img');
	img.dispatchEvent(new Event('load'));

	let count = 0;
	img.addEventListener('load', () => count++);

	set_hydrating(true);
	replay_events(img);
	set_hydrating(false);
	await Promise.resolve();

	expect(count).toBe(1);
	expect(img.__e).toBe(undefined);
	expect(img.outerHTML).toBe('<img>');

	img.dispatchEvent(new Event('load'));
	expect(count).toBe(2);
	expect(img.__e).toBe(undefined);
});

test('asClassComponent exposes the script hash', async () => {
	const component: any = asClassComponent(((renderer: Renderer) => {
		renderer.push(`<img${event_capture(renderer, 'onload')}>`);
	}) as any);
	const hashes = { script: [EVENT_CAPTURE_SCRIPT_SHA256] };

	expect(component.render({}, { csp: { hash: true } }).hashes).toEqual(hashes);
	expect((await component.render({}, { csp: { hash: true } })).hashes).toEqual(hashes);
});
