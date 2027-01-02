import { tick } from 'svelte';
import { test } from '../../test';

// Like `async-batch-merge-await-reselect`, but the batch with the request has pending work of its own,
// so it is only merged into the earlier one after the request settled
export default test({
	async test({ assert, target, logs }) {
		await tick();
		const [cached, request, reject, shift, pop] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const [p] = target.querySelectorAll('p');

		cached.click();
		await tick();
		request.click();
		await tick();

		reject.click();
		await tick();
		assert.htmlEqual(p.innerHTML, '0 0 0');

		// the later batch is done, and merged into the earlier one
		pop.click();
		await tick();
		assert.htmlEqual(p.innerHTML, '0 0 0');

		shift.click();
		await tick();
		assert.htmlEqual(p.innerHTML, '1 1 2');
		assert.htmlEqual(output.innerHTML, 'error-2 2');
		assert.equal(logs.filter((v) => v === 2).length, 1);
	}
});
