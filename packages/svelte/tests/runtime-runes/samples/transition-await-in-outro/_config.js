import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, raf }) {
		const [hide, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// the branch waits for the outro of `loading`, which is cut short when the promise resolves
		flushSync(() => hide.click());
		raf.tick(50);
		resolve.click();
		await Promise.resolve();
		await Promise.resolve();
		flushSync();
		raf.tick(200);
		await Promise.resolve();
		flushSync();
		assert.htmlEqual(output.innerHTML, '');
	}
});
