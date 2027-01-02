import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	async test({ assert, target, waitUntil }) {
		const [old] = target.querySelectorAll('div');
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// The old panel's scroll event arrives after the new one has mounted
		old.scrollTop = 40;
		flushSync(() => button.click());
		await waitUntil(() => !old.isConnected, 2000);

		const [next] = target.querySelectorAll('div');
		assert.equal(next.scrollTop, 0);
		assert.equal(output.textContent, '0');
	}
});
