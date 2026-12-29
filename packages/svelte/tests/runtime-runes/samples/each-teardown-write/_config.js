import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		button.click();
		await tick();

		assert.htmlEqual(output.innerHTML, '<p>b</p>');
	}
});
