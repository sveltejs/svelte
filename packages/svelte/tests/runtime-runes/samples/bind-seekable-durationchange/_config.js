import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [audio] = target.querySelectorAll('audio');
		const [output] = target.querySelectorAll('output');
		let end = 10;

		Object.defineProperty(audio, 'seekable', {
			value: { length: 1, start: () => 0, end: () => end }
		});

		flushSync(() => audio.dispatchEvent(new Event('loadedmetadata')));
		assert.htmlEqual(output.innerHTML, '10');

		end = 20;
		flushSync(() => audio.dispatchEvent(new Event('durationchange')));
		assert.htmlEqual(output.innerHTML, '20');
	}
});
