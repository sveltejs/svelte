import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [audio] = target.querySelectorAll('audio');
		const [output] = target.querySelectorAll('output');
		const ranges = { length: 1, start: () => 0, end: () => 10 };

		for (const name of ['buffered', 'seekable', 'played']) {
			Object.defineProperty(audio, name, { value: ranges });
		}

		flushSync(() => {
			audio.dispatchEvent(new Event('loadedmetadata'));
			audio.dispatchEvent(new Event('timeupdate'));
		});
		assert.htmlEqual(output.innerHTML, '1 1 1');

		// Calling load() at currentTime 0 fires emptied without a timeupdate.
		ranges.length = 0;
		flushSync(() => audio.dispatchEvent(new Event('emptied')));
		assert.htmlEqual(output.innerHTML, '0 0 0');
	}
});
