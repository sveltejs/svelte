import { tick } from 'svelte';
import { test } from '../../assert';

export default test({
	async test({ assert, target }) {
		const [output] = target.querySelectorAll('output');
		const [button] = target.querySelectorAll('button');
		assert.htmlEqual(output.innerHTML, '<p>a</p>');
		button.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '');
	}
});
