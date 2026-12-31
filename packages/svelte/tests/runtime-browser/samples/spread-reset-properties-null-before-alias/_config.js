import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	mode: ['client'],

	async test({ assert, target }) {
		const [switch_button] = target.querySelectorAll('button');
		const video = /** @type {HTMLVideoElement} */ (target.querySelector('video'));

		const camera = video.srcObject;
		let stream = camera;
		let writes = 0;

		Object.defineProperty(video, 'srcObject', {
			configurable: true,
			get: () => stream,
			set: (value) => {
				writes++;
				stream = value;
			}
		});

		flushSync(() => switch_button.click());
		assert.equal(writes, 1);
		assert.equal(video.srcObject instanceof MediaStream, true);
		assert.equal(video.srcObject === camera, false);

		flushSync(() => switch_button.click());
		assert.equal(writes, 2);
		assert.equal(video.srcObject, camera);
	}
});
