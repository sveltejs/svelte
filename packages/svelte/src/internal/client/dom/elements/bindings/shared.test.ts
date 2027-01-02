// @vitest-environment jsdom
import { assert, expect, test, vi } from 'vitest';
import { flushSync } from '../../../../../index-client.js';
import {
	effect,
	effect_root,
	pause_effect,
	render_effect,
	resume_effect
} from '../../../reactivity/effects.js';
import { active_effect } from '../../../runtime.js';
import type { Effect } from '../../../types.js';
import { bind_paused } from './media.js';
import { guard_binding } from './shared.js';

test.each([
	['render', render_effect],
	['queued', effect]
] as const)(
	'binding guards preserve their %s owner and resume after an outro is reversed',
	(_, create_effect) => {
		let root!: Effect;
		let callback!: (value: number) => void;
		const values: number[] = [];
		const destroy = effect_root(() => {
			root = active_effect!;
			create_effect(() => {
				// Without preserving this otherwise-empty effect, it would be pruned.
				callback = guard_binding((value: number) => values.push(value));
			});
		});
		flushSync();

		callback(1);
		pause_effect(root, undefined, false);
		callback(2);
		resume_effect(root);
		callback(3);
		destroy();
		callback(4);

		assert.deepEqual(values, [1, 3]);
	}
);

test.each(['active', 'inert', 'destroyed'])(
	'play rejection preserves the error but only updates an active binding (%s)',
	async (state) => {
		let root!: Effect;
		let reject_play!: (error: Error) => void;
		const pending = new Promise<void>((_, reject) => (reject_play = reject));
		const caught = vi.spyOn(pending, 'catch');
		const media = document.createElement('audio');
		media.play = () => pending;
		const values: boolean[] = [];
		const destroy = effect_root(() => {
			root = active_effect!;
			bind_paused(
				media,
				() => false,
				(value) => values.push(value)
			);
		});
		flushSync();
		assert.equal(caught.mock.results.length, 1);

		if (state === 'inert') pause_effect(root, undefined, false);
		if (state === 'destroyed') destroy();

		const error = new Error('play failed');
		reject_play(error);
		try {
			await expect(caught.mock.results[0].value).rejects.toBe(error);
			assert.deepEqual(values, state === 'active' ? [true] : []);
		} finally {
			if (state !== 'destroyed') destroy();
		}
	}
);
