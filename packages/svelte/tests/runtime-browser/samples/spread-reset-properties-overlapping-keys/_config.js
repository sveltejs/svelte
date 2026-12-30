import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	mode: ['client'],

	async test({ assert, target }) {
		const [drop_last_key, restore_last_key, drop_stream_override, restore_stream_override] =
			target.querySelectorAll('button');
		const [overlapping_video, stream_video] = target.querySelectorAll('video');

		/**
		 * @param {HTMLVideoElement} element
		 * @param {boolean} muted
		 */
		function check_muted(element, muted) {
			assert.equal(element.muted, muted);
			assert.equal(element.hasAttribute('muted'), true);
			assert.equal(element.getAttribute('muted'), 'false');
			assert.equal(element.defaultMuted, true);
		}

		// the last key sets the property, the string key sets the attribute
		check_muted(overlapping_video, false);
		for (let i = 0; i < 2; i++) {
			flushSync(() => drop_last_key.click());
			check_muted(overlapping_video, true);
			flushSync(() => restore_last_key.click());
			check_muted(overlapping_video, false);
		}

		// removing one stream key keeps the surviving one
		const screen = stream_video.srcObject;
		assert.equal(screen instanceof MediaStream, true);
		flushSync(() => drop_stream_override.click());
		const camera = stream_video.srcObject;
		assert.equal(camera instanceof MediaStream, true);
		assert.equal(camera === screen, false);
		flushSync(() => restore_stream_override.click());
		assert.equal(stream_video.srcObject, screen);
	}
});
