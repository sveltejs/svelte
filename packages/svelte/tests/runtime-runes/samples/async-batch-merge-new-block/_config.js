import { tick } from 'svelte';
import { test } from '../../test';

// Blocks that were created in a batch that is merged into an earlier one
// don't run again if none of the values they read changed
export default test({
	async test({ assert, target, logs }) {
		await tick();
		const [a, show, resolve] = target.querySelectorAll('button');

		// pending
		a.click();
		await tick();

		// writes `b`, too, so the pending batch takes this one over
		show.click();
		await tick();

		resolve.click();
		await tick();

		assert.htmlEqual(target.querySelector('p')?.outerHTML ?? '', '<p>1 2</p>');
		assert.htmlEqual(target.querySelector('em')?.outerHTML ?? '', '<em>data-1</em>');
		assert.deepEqual(logs, ['load', 1, 'tag', 'em']);
	}
});
