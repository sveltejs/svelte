import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		await tick();
		button.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<div><b>2</b></div>');
		assert.deepEqual(logs.splice(0), ['child', 'parent']);
	}
});
