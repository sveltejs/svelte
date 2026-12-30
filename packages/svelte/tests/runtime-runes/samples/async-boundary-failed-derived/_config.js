import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		await tick();
		const [go, fail, resolve] = target.querySelectorAll('button');
		go.click();
		await tick();
		fail.click();
		await tick();
		let [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, 'status: 200, label: ok');
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'status: 403, label: forbidden');

		// Resetting the boundary also initializes a branch outside traversal.
		go.click();
		await tick();
		const reset = target.querySelectorAll('button')[3];
		reset.click();
		// The handler must see the latest state both before and after reset,
		// even though the new branch initializes in the batch's held view.
		assert.deepEqual(logs, [200, 200]);
		await tick();
		[output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, 'status: 403, label: forbidden');
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'status: 200, label: ok');
	}
});
