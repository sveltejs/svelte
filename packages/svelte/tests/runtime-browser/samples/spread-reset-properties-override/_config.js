import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	test({ assert, target }) {
		const [swap] = target.querySelectorAll('button');
		const [first, second] = target.querySelectorAll('video');
		const [audio] = target.querySelectorAll('audio');
		const [input] = target.querySelectorAll('input');
		const screen = first.srcObject;
		const camera = second.srcObject;

		assert.equal(screen instanceof MediaStream, true);
		assert.equal(camera instanceof MediaStream, true);
		assert.equal(screen === camera, false);

		// Assigning srcObject twice would restart media loading.
		let stream = camera;
		let writes = 0;
		Object.defineProperty(second, 'srcObject', {
			get: () => stream,
			set: (value) => {
				writes++;
				stream = value;
			}
		});

		// Removing a shadowed key shouldn't undo a user edit.
		assert.equal(input.indeterminate, true);
		input.click();
		flushSync(() => swap.click());
		assert.equal(input.indeterminate, false);
		assert.equal(first.srcObject, camera);
		assert.equal(second.srcObject, screen);
		assert.equal(writes, 1);
		assert.equal(audio.muted, false);
		assert.equal(audio.defaultMuted, true);

		flushSync(() => swap.click());
		assert.equal(audio.defaultMuted, true);
	}
});
