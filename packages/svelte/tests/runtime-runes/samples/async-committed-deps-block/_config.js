import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target }) {
		const [wait, update, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// The if block reads `selected` before the batch knows it must defer.
		wait.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '10');

		update.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '11');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '20');
	}
});
