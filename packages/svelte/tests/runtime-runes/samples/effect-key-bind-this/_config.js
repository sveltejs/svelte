import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		logs.length = 0;
		button.click();
		await tick();
		assert.deepEqual(logs, ['cleanup', 1, 1, 2, 2, '2']);
	}
});
