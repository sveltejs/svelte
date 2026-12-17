import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();
		const [invalidate, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '<p>valid</p>');

		invalidate.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>valid</p>');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>owner failed: invalid</p>');
	}
});
