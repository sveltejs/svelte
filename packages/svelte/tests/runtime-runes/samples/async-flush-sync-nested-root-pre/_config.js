import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	warnings: [
		'`flushSync` cannot flush updates synchronously during tree construction, reactive rendering, a fork, or teardown. Its callback will still run, but pending updates will not be flushed by this call'
	],
	async test({ assert, target, logs }) {
		await tick();

		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '0/0');

		button.click();
		await tick();

		assert.deepEqual(logs, ['in $effect.pre: 0/0']);
		assert.htmlEqual(output.innerHTML, '1/2');
	}
});
