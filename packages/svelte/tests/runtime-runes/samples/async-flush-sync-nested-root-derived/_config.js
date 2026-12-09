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
		assert.htmlEqual(output.innerHTML, '0');

		button.click();

		assert.deepEqual(logs, ['after reading $derived: 1 0']);

		await tick();
		assert.htmlEqual(output.innerHTML, '1');
	}
});
