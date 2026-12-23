import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	test({ assert, target }) {
		function check_muted() {
			const media = /** @type {NodeListOf<HTMLMediaElement>} */ (
				target.querySelectorAll('video, audio')
			);
			assert.deepEqual(
				Array.from(media, (m) => [m.getAttribute('muted'), m.muted]),
				[
					['muted', true],
					['', true],
					['', true],
					[null, false],
					['', true],
					['', true],
					['', true]
				]
			);
		}

		check_muted();
		flushSync(() => target.querySelector('button')?.click());
		check_muted();
	}
});
