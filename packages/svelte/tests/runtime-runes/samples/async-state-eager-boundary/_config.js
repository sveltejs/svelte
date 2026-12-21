import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [navigate, update, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '<p>a</p>');

		navigate.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>a</p>');

		// The sole reader must stay subscribed to prefix after the eager read fails.
		update.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>new: a</p>');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>b</p>');
	}
});
