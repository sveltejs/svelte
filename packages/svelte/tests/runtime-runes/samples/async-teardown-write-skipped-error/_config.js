import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	skip_no_async: true,
	async test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		await tick();

		assert.throws(() => flushSync(() => button.click()), /Cannot read properties of null/);
		await tick();

		// the update that removes the child failed, so the child is still there and has to work
		assert.htmlEqual(output.innerHTML, 'child ok');
		assert.deepEqual(logs, ['mount']);
	}
});
