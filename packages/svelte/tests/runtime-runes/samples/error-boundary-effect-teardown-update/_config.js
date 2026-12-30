import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		flushSync(() => button.click());
		await tick();

		assert.deepEqual(logs, [0, 'cleanup', 'Error: boom']);
		assert.htmlEqual(target.innerHTML, '<p>caught</p>');
	}
});
