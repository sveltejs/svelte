import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [start, wait, peek, resolve, finish] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		start.click();
		await tick();
		wait.click();
		await tick();
		peek.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '10');
		assert.deepEqual(logs, [20]);

		// The cached value takes over without another evaluation of `selected`.
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '20');
		assert.deepEqual(logs, [20, 'disconnected']);

		finish.click();
		await tick();
	}
});
