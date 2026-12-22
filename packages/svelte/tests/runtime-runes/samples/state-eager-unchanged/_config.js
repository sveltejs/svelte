import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [two, one] = target.querySelectorAll('button');
		assert.deepEqual(logs, [0, '0:0']);

		// Only the reader of count should rerun, and only once.
		two.click();
		await tick();
		assert.deepEqual(logs, [0, '0:0', '2:0']);

		one.click();
		await tick();
		assert.deepEqual(
			logs.filter((x) => typeof x === 'number'),
			[0, 1]
		);
		assert.deepEqual(
			logs.filter((x) => typeof x === 'string'),
			['0:0', '2:0', '3:1']
		);
	}
});
