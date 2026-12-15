import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [two, one] = target.querySelectorAll('button');
		assert.deepEqual(logs, [0]);

		two.click();
		await tick();
		assert.deepEqual(logs, [0]);

		one.click();
		await tick();
		assert.deepEqual(logs, [0, 1]);
	}
});
