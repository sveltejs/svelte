import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		await tick();
		const [start, increment] = target.querySelectorAll('button');
		start.click();
		await tick();
		increment.click();
		await tick();
		assert.deepEqual(logs, ['0:0', '1:1']);
	}
});
