import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	warnings: [
		'`flushSync` is a no-op while updates are being processed. Its callback will still run, but pending updates will not be flushed by this call'
	],
	async test({ assert, target, logs }) {
		await tick();
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '<p>hello</p>');
		assert.deepEqual(logs, ['effect']);
	}
});
