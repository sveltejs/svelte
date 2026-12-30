import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, raf }) {
		const [hide, resolve, hide_rejected, reject] = target.querySelectorAll('button');
		const [output, rejected, message] = target.querySelectorAll('output');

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

		// the same when the promise rejects inside a boundary, which must still report the error
		flushSync(() => hide_rejected.click());
		raf.tick(250);
		reject.click();
		for (let i = 0; i < 5; i++) await Promise.resolve();
		flushSync();
		assert.htmlEqual(message.innerHTML, 'failed');
		assert.htmlEqual(rejected.innerHTML, '');
	}
});
