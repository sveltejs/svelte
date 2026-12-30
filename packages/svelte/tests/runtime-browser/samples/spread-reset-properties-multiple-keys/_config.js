import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	mode: ['client'],

	async test({ assert, target }) {
		const [
			remove_video_override,
			restore_video_override,
			remove_input_override,
			restore_input_override,
			drop_uppercase,
			restore_uppercase
		] = target.querySelectorAll('button');
		const [video, string_video] = target.querySelectorAll('video');
		const checkbox = /** @type {HTMLInputElement} */ (target.querySelector('input'));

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

		// spread before static muted="false"
		check_muted(video, false);
		for (let i = 0; i < 2; i++) {
			flushSync(() => remove_video_override.click());
			check_muted(video, false);
			flushSync(() => restore_video_override.click());
			check_muted(video, false);
		}

		// spread before static indeterminate="false"
		assert.equal(checkbox.indeterminate, true);
		assert.equal(checkbox.hasAttribute('indeterminate'), true);
		for (let i = 0; i < 2; i++) {
			flushSync(() => remove_input_override.click());
			assert.equal(checkbox.indeterminate, false);
			assert.equal(checkbox.hasAttribute('indeterminate'), true);
			assert.equal(checkbox.getAttribute('indeterminate'), 'false');
			flushSync(() => restore_input_override.click());
			assert.equal(checkbox.indeterminate, true);
			assert.equal(checkbox.hasAttribute('indeterminate'), true);
			assert.equal(checkbox.getAttribute('indeterminate'), 'false');
		}

		// pure spread with the same string attribute under two casings
		check_muted(string_video, false);
		for (let i = 0; i < 2; i++) {
			flushSync(() => drop_uppercase.click());
			check_muted(string_video, false);
			flushSync(() => restore_uppercase.click());
			check_muted(string_video, false);
		}
	}
});
