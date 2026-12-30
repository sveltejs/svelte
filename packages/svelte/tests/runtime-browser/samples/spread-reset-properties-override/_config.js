import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	mode: ['client'],

	async test({ assert, target }) {
		const [remove, override] = target.querySelectorAll('button');
		const video = /** @type {HTMLVideoElement} */ (target.querySelector('video'));

		assert.equal(video.srcObject instanceof MediaStream, true);
		const screen = video.srcObject;

		flushSync(() => remove.click());
		const camera = video.srcObject;
		assert.equal(camera instanceof MediaStream, true);
		assert.equal(camera === screen, false);

		flushSync(() => override.click());
		assert.equal(video.srcObject, screen);

		flushSync(() => remove.click());
		assert.equal(video.srcObject, camera);
	}
});
