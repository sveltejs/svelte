import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	skip_no_async: true,
	async test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');

		await tick();
		button.click();
		await tick();

		assert.deepEqual(logs, ['setup 1', 'teardown 1']);
	}
});
