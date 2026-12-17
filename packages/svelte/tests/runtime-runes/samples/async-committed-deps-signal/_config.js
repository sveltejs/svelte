import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		button.click();
		await tick();
		assert.deepEqual(logs, [true, false]);
		assert.htmlEqual(output.innerHTML, '2');
	}
});
