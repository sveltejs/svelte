import { tick } from 'svelte';
import { test } from '../../test';

// If a block's eager re-run deselects its branch, the batch that takes over the write
// must not run what's inside that branch — it would throw, as `item` is gone
export default test({
	async test({ assert, target, errors }) {
		await tick();
		const [start, clear] = target.querySelectorAll('button');
		assert.htmlEqual(target.querySelector('span')?.outerHTML ?? '', '<span>hi</span>');

		start.click();
		await tick();

		clear.click();
		await tick();
		await tick();

		assert.deepEqual(errors, []);
	}
});
