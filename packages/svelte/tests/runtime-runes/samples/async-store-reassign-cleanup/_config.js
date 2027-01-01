import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		await tick();
		const [reset] = target.querySelectorAll('button');
		const [p] = target.querySelectorAll('p');
		assert.deepEqual(logs.splice(0), ['open', 1]);

		// the update waits for the template, which already reads the store again
		reset.click();
		await tick();
		assert.deepEqual(logs, ['close', 1, 'open', 2]);
		assert.htmlEqual(p.innerHTML, '2');
	}
});
