import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [video] = target.querySelectorAll('video');
		const [output] = target.querySelectorAll('output');
		let duration = 10;
		let width = 640;
		let height = 360;

		Object.defineProperties(video, {
			duration: { get: () => duration },
			videoWidth: { get: () => width },
			videoHeight: { get: () => height }
		});

		flushSync(() => {
			video.dispatchEvent(new Event('durationchange'));
			video.dispatchEvent(new Event('resize'));
		});
		assert.htmlEqual(output.innerHTML, '10 640 360');

		duration = NaN;
		width = height = 0;
		flushSync(() => video.dispatchEvent(new Event('emptied')));
		assert.htmlEqual(output.innerHTML, 'NaN 0 0');
	}
});
