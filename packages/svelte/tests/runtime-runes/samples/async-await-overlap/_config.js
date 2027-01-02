import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();
		const [first, second, finish_first, resolve_first, finish_second] =
			target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		first.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'pending / 0 / 0');
		second.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '2 / 0 / 0');

		// The first batch commits while the second is still pending. Neither the
		// first query's pending state nor its eventual result should be shown again.
		finish_first.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '2 / 1 / 0');
		resolve_first.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '2 / 1 / 0');
		finish_second.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '2 / 1 / 2');
	}
});
