import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		button.click();
		await tick();
		await tick();

		assert.htmlEqual(output.innerHTML, '<p>loaded</p>');
		assert.deepEqual(logs, []);
	}
});
