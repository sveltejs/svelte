import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [audio] = target.querySelectorAll('audio');
		const [output] = target.querySelectorAll('output');
		let paused = false;
		Object.defineProperty(audio, 'paused', { get: () => paused });

		flushSync(() => audio.dispatchEvent(new Event('play')));
		assert.htmlEqual(output.innerHTML, 'Pause');

		// Removing the source and calling load() resets paused without firing pause.
		paused = true;
		flushSync(() => audio.dispatchEvent(new Event('emptied')));
		assert.htmlEqual(output.innerHTML, 'Play');
	}
});
