import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true
	},

	test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		flushSync(() => button.click());

		assert.deepEqual(logs, ['init', 0, 'update', 1, 'caught']);
	}
});
