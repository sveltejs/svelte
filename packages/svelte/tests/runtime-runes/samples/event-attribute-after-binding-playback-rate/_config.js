import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		flushSync();

		const audio = /** @type {HTMLAudioElement} */ (target.querySelector('audio'));
		const p = target.querySelector('p');

		audio.playbackRate = 2;
		flushSync();

		assert.htmlEqual(p?.innerHTML ?? '', '2 2');
	}
});
