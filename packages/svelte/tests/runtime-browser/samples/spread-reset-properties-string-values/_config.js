import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	mode: ['client'],

	async test({ assert, target }) {
		const [remove, override] = target.querySelectorAll('button');
		const [string_video, empty_video] = target.querySelectorAll('video');
		const checkbox = /** @type {HTMLInputElement} */ (target.querySelector('input'));

		assert.equal(string_video.muted, false);
		assert.equal(empty_video.muted, true);
		assert.equal(checkbox.indeterminate, false);

		for (let i = 0; i < 2; i++) {
			flushSync(() => remove.click());

			assert.equal(string_video.muted, false);
			assert.equal(string_video.hasAttribute('muted'), true);
			assert.equal(empty_video.muted, false);
			assert.equal(empty_video.hasAttribute('muted'), true);
			assert.equal(checkbox.indeterminate, false);

			flushSync(() => override.click());

			assert.equal(string_video.muted, false);
			assert.equal(empty_video.muted, true);
			assert.equal(checkbox.indeterminate, false);
		}
	}
});
