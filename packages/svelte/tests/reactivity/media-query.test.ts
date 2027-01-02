// @vitest-environment jsdom
import '../helpers.js'; // for the matchMedia polyfill
import { expect, test, vi } from 'vitest';
import { flushSync } from 'svelte';
import { MediaQuery } from 'svelte/reactivity';
import { effect_root, render_effect } from '../../src/internal/client/reactivity/effects.js';

test('MediaQuery removes its change listener when the last subscriber is destroyed', () => {
	const query = '(min-width: 800px)';
	const media = window.matchMedia(query);
	const add_listener = vi.spyOn(media, 'addEventListener');
	const remove_listener = vi.spyOn(media, 'removeEventListener');
	vi.mocked(window.matchMedia).mockReturnValueOnce(media);

	const media_query = new MediaQuery(query);
	const destroy = effect_root(() => {
		render_effect(() => {
			expect(media_query.current).toBe(false);
		});
	});

	destroy();
	flushSync();

	expect(add_listener).toHaveBeenCalledTimes(1);
	expect(remove_listener.mock.calls).toEqual(add_listener.mock.calls);
});

test.each([
	['ScReEn', 'ScReEn'],
	['ONLY PRINT, SCREEN', 'ONLY PRINT, SCREEN'],
	['min-width: 800px', '(min-width: 800px)'],
	['min-width: calc(100px + 100px)', '(min-width: calc(100px + 100px))'],
	[' (min-width: 800px)', ' (min-width: 800px)'],
	[
		'/* phones */ (width < 600px), (height < 450px)',
		'/* phones */ (width < 600px), (height < 450px)'
	],
	['handheld, (max-width: 600px)', 'handheld, (max-width: 600px)'],
	['width: min(100px, 50vw)', '(width: min(100px, 50vw))'],
	['/* phones, tablets */ max-width: 1024px', '(/* phones, tablets */ max-width: 1024px)'],
	['/* screen */ min-width: 800px', '(/* screen */ min-width: 800px)']
])('MediaQuery passes %s to matchMedia as %s', (query, expected) => {
	new MediaQuery(query);
	expect(window.matchMedia).toHaveBeenLastCalledWith(expected);
});
