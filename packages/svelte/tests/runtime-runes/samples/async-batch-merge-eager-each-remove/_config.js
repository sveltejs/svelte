import { tick } from 'svelte';
import { test } from '../../test';

// The batch that takes over the removal of an item must skip that item, rather than run its (now invalid) content
export default test({
	async test({ assert, target }) {
		await tick();
		const [a, trigger, resolve] = target.querySelectorAll('button');
		assert.htmlEqual(target.querySelector('span')?.outerHTML ?? '', '<span>hi</span>');

		// pending
		a.click();
		await tick();

		// the effect writes `items` and `b` in a new batch, which the pending one takes over
		trigger.click();
		await tick();

		resolve.click();
		await tick();

		assert.htmlEqual(target.querySelector('p')?.outerHTML ?? '', '<p>1 1</p>');
		assert.equal(target.querySelectorAll('span').length, 0);
	}
});
