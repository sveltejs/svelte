import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [wait, peek, update, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '10');

		wait.click();
		await tick();
		peek.click();
		await tick();
		assert.deepEqual(logs, [20]);
		assert.htmlEqual(output.innerHTML, '10');

		// The displayed view must still react to values[0] until the gate resolves.
		update.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '11');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '20');
	}
});
