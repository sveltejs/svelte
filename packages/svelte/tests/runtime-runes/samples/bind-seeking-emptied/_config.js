import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [audio] = target.querySelectorAll('audio');
		const [output] = target.querySelectorAll('output');
		let seeking = true;

		Object.defineProperty(audio, 'seeking', { get: () => seeking });

		flushSync(() => audio.dispatchEvent(new Event('seeking')));
		assert.htmlEqual(output.innerHTML, 'true');

		// Changing the source during a seek fires emptied without a seeked.
		seeking = false;
		flushSync(() => audio.dispatchEvent(new Event('emptied')));
		assert.htmlEqual(output.innerHTML, 'false');
	}
});
