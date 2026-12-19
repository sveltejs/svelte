import { flushSync } from 'svelte';
import { ok, test } from '../../assert';

export default test({
	mode: ['client', 'hydrate'],
	test({ assert, target }) {
		function check_muted() {
			for (const media of [target.querySelector('video'), target.querySelector('audio')]) {
				ok(media);
				assert.equal(media.hasAttribute('muted'), true, 'The muted attribute should be present');
				assert.equal(media.muted, true);
			}
		}

		check_muted();
		flushSync(() => target.querySelector('button')?.click());
		check_muted();
	}
});
