import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [button, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		button.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '0');
		assert.deepEqual(logs, [1, 'gone', 2]);

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '2');
	}
});
