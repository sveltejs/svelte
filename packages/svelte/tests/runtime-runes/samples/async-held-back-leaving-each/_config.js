import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();
		const [remove, shared, independent, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		remove.click();
		await tick();

		// This update shares a write with the removal, so it must skip the outgoing item.
		shared.click();
		await tick();
		assert.deepEqual(logs, ['0:0']);
		assert.htmlEqual(output.innerHTML, '0:0');

		// An independent update still sees the item and the committed value of `shared`.
		independent.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '0:1');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'empty (2)');
	}
});
