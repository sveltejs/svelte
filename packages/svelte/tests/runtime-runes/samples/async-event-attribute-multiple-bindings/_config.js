import { tick } from 'svelte';
import { create_deferred } from '../../../helpers';
import { test } from '../../test';

const volume = create_deferred();
const muted = create_deferred();

export default test({
	mode: ['hydrate'],
	server_props: { initial_volume: 1, initial_muted: false },
	props: { initial_volume: volume.promise, initial_muted: muted.promise },

	async test({ assert, target, logs }) {
		const [audio] = target.querySelectorAll('audio');

		volume.resolve(1);
		await tick();
		audio.volume = 0.25;
		assert.deepEqual(logs, [0.25, 'pending']);

		muted.resolve(false);
		await tick();
		audio.muted = true;
		audio.volume = 0.75;
		assert.deepEqual(logs, [0.25, 'pending', 0.25, true, 0.75, true]);
	}
});
