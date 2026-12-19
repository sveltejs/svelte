import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, raf }) {
		const [hide, reject] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => hide.click());
		raf.tick(100);

		// the boundary fails after the outro of `short` has finished, which must not
		// count again when it is destroyed, while the outro of `long` still runs
		reject.click();
		await Promise.resolve();
		await Promise.resolve();
		flushSync();
		assert.equal(output.querySelector('p:last-child')?.textContent, 'long');

		raf.tick(300);
		assert.htmlEqual(output.innerHTML, '');
	}
});
