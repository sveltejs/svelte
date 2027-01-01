import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	mode: ['client'],

	async test({ assert, target }) {
		const [toggle] = target.querySelectorAll('button');
		const [before, after, empty, strings, overlapping] = target.querySelectorAll('video');
		const [first, second] = target.querySelectorAll('input');

		/** @param {boolean} active */
		function check(active) {
			// String values set attributes independently of the boolean properties.
			for (const video of [before, after, strings, overlapping]) {
				assert.equal(video.getAttribute('muted'), 'false');
				assert.equal(video.defaultMuted, true);
			}
			assert.equal(empty.getAttribute('muted'), '');
			assert.equal(before.muted, false);
			assert.equal(after.muted, false);
			assert.equal(empty.muted, active);
			assert.equal(strings.muted, false);
			assert.equal(overlapping.muted, !active);

			assert.equal(first.getAttribute('indeterminate'), 'false');
			assert.equal(second.getAttribute('indeterminate'), 'false');
			assert.equal(first.indeterminate, false);
			assert.equal(second.indeterminate, active);
		}

		check(true);
		for (let i = 0; i < 2; i++) {
			flushSync(() => toggle.click());
			check(false);
			flushSync(() => toggle.click());
			check(true);
		}
	}
});
