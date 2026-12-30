import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	test({ assert, target }) {
		function check_muted(overrides_removed = false) {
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
					['', true],
					overrides_removed ? ['muted', true] : ['', true],
					overrides_removed ? ['', true] : [null, false],
					['', true]
				]
			);
		}

		const [remount, remove_overrides] = target.querySelectorAll('button');

		check_muted();
		flushSync(() => remount.click());
		check_muted();
		flushSync(() => remove_overrides.click());
		check_muted(true);
	}
});
