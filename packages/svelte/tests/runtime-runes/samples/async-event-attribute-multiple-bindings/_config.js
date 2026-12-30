import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],

	async test({ assert, target, logs }) {
		const audio = /** @type {HTMLAudioElement} */ (target.querySelector('audio'));

		// `bind:volume` is attached, `bind:muted` is still waiting for `muted`
		await new Promise((r) => setTimeout(r, 10));
		logs.length = 0;
		audio.volume = 0.25;
		audio.volume = 0.5;
		assert.deepEqual(logs, [0.25, 0.25, 0.5, 0.5]);

		// both are attached
		await new Promise((r) => setTimeout(r, 100));
		await tick();
		logs.length = 0;
		audio.volume = 0.75;
		assert.deepEqual(logs, [0.75, 0.75]);
	}
});
