import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	mode: ['client'],

	async test({ assert, target }) {
		const [set_null, set_undefined, omit, set, other_casing] = target.querySelectorAll('button');
		const video = /** @type {HTMLVideoElement} */ (target.querySelector('video'));
		const audio = /** @type {HTMLAudioElement} */ (target.querySelector('audio'));
		const input = /** @type {HTMLInputElement} */ (target.querySelector('input'));

		/** @param {boolean} active */
		function check(active) {
			assert.equal(video.muted, active);
			assert.equal(video.srcObject !== null, active);
			assert.equal(audio.muted, active);
			assert.equal(audio.srcObject !== null, active);
			assert.equal(input.indeterminate, active);
		}

		check(true);

		for (const reset of [set_null, set_undefined, omit]) {
			flushSync(() => reset.click());
			check(false);

			flushSync(() => set.click());
			check(true);
		}

		// the same properties, from keys with other casing
		const stream = video.srcObject;
		flushSync(() => other_casing.click());
		check(true);
		assert.equal(video.srcObject !== stream, true);

		flushSync(() => omit.click());
		check(false);
	}
});
