import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		await tick();
		button.click();
		await tick();

		assert.htmlEqual(output.innerHTML, 'failed');
		assert.deepEqual(logs, ['effect_update_depth_exceeded']);
	}
});
