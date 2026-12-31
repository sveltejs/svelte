import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();
		const [run] = target.querySelectorAll('button');
		run.click();
		await tick();

		// The rejection after await does not inherit the synchronous read.
		assert.deepEqual(logs, ['load false', 'async']);
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, 'async');
	}
});
