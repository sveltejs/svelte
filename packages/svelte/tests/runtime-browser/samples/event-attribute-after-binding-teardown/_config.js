import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	mode: ['client'],
	async test({ assert, target }) {
		const [audio] = target.querySelectorAll('audio');
		const [output] = target.querySelectorAll('output');

		// Only native events flush microtasks between listeners
		const changed = new Promise((resolve) =>
			audio.addEventListener('volumechange', resolve, { once: true })
		);
		audio.muted = true;
		await changed;
		flushSync();
		assert.equal(target.querySelector('audio'), null);
		assert.htmlEqual(output.innerHTML, 'true');

		// Later events on the detached element are ignored
		audio.dispatchEvent(new Event('volumechange'));
		flushSync();
		assert.htmlEqual(output.innerHTML, 'true');
	}
});
