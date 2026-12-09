import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	warnings: [
		'`flushSync` cannot flush updates synchronously during tree construction, reactive rendering, a fork, or teardown. Its callback will still run, but pending updates will not be flushed by this call'
	],
	async test({ assert, target, logs }) {
		await tick();

		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, 'ready');
		assert.deepEqual(logs, ['after init flushSync', 'init effect']);
	}
});
