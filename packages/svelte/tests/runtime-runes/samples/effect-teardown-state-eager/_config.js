import { tick } from 'svelte';
import { test } from '../../test';
import { flushSync } from 'svelte';

export default test({
	async test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');

		assert.deepEqual(logs, [
			'value in effect: 0'
		]);

		flushSync(() => button.click());

		assert.deepEqual(logs, [
			'value in effect: 0',
			'value in teardown: 0',
			'latest value: 1',
			'latest derived: 2',
			'value in effect: 1'
		]);
	}
});
