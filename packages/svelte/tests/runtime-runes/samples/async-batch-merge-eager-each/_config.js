import { tick } from 'svelte';
import { test } from '../../test';

// Like `async-batch-merge-eager-block`, but for the items of an each block
export default test({
	async test({ assert, target }) {
		await tick();
		const [a, trigger, resolve] = target.querySelectorAll('button');

		// pending
		a.click();
		await tick();

		// the effect writes `items` and `b` in a new batch, which the pending one takes over
		trigger.click();
		await tick();
		assert.equal(target.querySelectorAll('span').length, 0);

		resolve.click();
		await tick();

		assert.htmlEqual(target.querySelector('p')?.outerHTML ?? '', '<p>1 1</p>');
		assert.htmlEqual(target.querySelector('span')?.outerHTML ?? '', '<span>visible</span>');
	}
});
