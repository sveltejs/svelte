import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		flushSync();

		const audio = /** @type {HTMLAudioElement} */ (target.querySelector('audio'));
		const p = target.querySelector('p');

		audio.muted = true;
		audio.dispatchEvent(new Event('volumechange'));
		flushSync();

		// the binding removes the element, but the event is still delivered to the handler
		assert.equal(target.querySelector('audio'), null);
		assert.htmlEqual(p?.innerHTML ?? '', 'true 1');

		// later events on the detached element are not
		audio.dispatchEvent(new Event('volumechange'));
		flushSync();

		assert.htmlEqual(p?.innerHTML ?? '', 'true 1');
	}
});
