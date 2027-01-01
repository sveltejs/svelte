import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	mode: ['client'],

	async test({ assert, target }) {
		const [swap] = target.querySelectorAll('button');
		const [first, second] = target.querySelectorAll('video');
		const screen = first.srcObject;
		const camera = second.srcObject;

		assert.equal(screen instanceof MediaStream, true);
		assert.equal(camera instanceof MediaStream, true);
		assert.equal(screen === camera, false);

		// A null srcObject before a new srcobject must not cause a second write.
		let stream = camera;
		let writes = 0;
		Object.defineProperty(second, 'srcObject', {
			configurable: true,
			get: () => stream,
			set: (value) => {
				writes++;
				stream = value;
			}
		});

		for (let i = 0; i < 2; i++) {
			flushSync(() => swap.click());
			assert.equal(first.srcObject, camera);
			assert.equal(second.srcObject, screen);
			assert.equal(writes, 1);

			flushSync(() => swap.click());
			assert.equal(first.srcObject, screen);
			assert.equal(second.srcObject, camera);
			assert.equal(writes, 2);
			writes = 0;
		}
	}
});
