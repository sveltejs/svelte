import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	test({ assert, target }) {
		const [toggle] = target.querySelectorAll('button');
		const [video] = target.querySelectorAll('video');
		const [input] = target.querySelectorAll('input');
		const [audio] = target.querySelectorAll('audio');

		assert.equal(video.muted, true);
		assert.equal(video.srcObject instanceof MediaStream, true);
		assert.equal(input.indeterminate, true);

		// A string sets the attribute, not the live property.
		audio.muted = true;
		flushSync(() => toggle.click());

		assert.equal(video.muted, false);
		assert.equal(video.defaultMuted, false);
		assert.equal(video.srcObject, null);
		assert.equal(input.indeterminate, false);
		assert.equal(audio.defaultMuted, false);
		assert.equal(audio.muted, true);
	}
});
