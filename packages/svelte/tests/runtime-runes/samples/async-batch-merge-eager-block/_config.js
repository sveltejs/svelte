import { tick } from 'svelte';
import { test } from '../../test';

// A block that re-runs because of an effect's write selects its branch for the batch of that write.
// If that batch is merged into an earlier one, the earlier batch has to select the branch, too
export default test({
	async test({ assert, target }) {
		await tick();
		const [a, trigger, resolve] = target.querySelectorAll('button');

		// pending
		a.click();
		await tick();

		// the effect writes `visible` and `b` in a new batch, which the pending one takes over
		trigger.click();
		await tick();
		assert.htmlEqual(target.querySelector('span')?.outerHTML ?? '', '');

		resolve.click();
		await tick();

		assert.htmlEqual(target.querySelector('p')?.outerHTML ?? '', '<p>1 1</p>');
		assert.htmlEqual(target.querySelector('span')?.outerHTML ?? '', '<span>visible</span>');
	}
});
