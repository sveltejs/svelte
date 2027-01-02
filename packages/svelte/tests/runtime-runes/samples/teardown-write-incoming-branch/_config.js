import { flushSync, tick } from 'svelte';
import { test } from '../../test';

// the outgoing page clears `host` after the incoming one has rendered its `{#if host}`
export default test({
	async test({ assert, target, logs }) {
		await tick();

		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		for (const flush of [tick, () => flushSync()]) {
			logs.length = 0;
			button.click();
			await flush();

			assert.htmlEqual(output.innerHTML, '<p>no host</p>');
			assert.deepEqual(logs, ['mount null']);

			button.click();
			await tick();
		}
	}
});
