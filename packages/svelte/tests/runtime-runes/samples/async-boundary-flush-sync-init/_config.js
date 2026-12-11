import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	warnings: [
		'In Svelte 6, `flushSync` will be a no-op while updates are being processed. Its callback will still run, but pending updates will not be flushed by this call. Using the `experimental.async` flag opts into this behaviour today'
	],
	async test({ assert, target, logs }) {
		await tick();
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '<p>hello</p>');
		assert.deepEqual(logs, ['effect']);
	}
});
