import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [navigate, update, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '<p>a</p><p>a</p><p>a</p>');

		navigate.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>a</p><p>a</p><p>a</p>');

		// When the eager reads fail, both should reflect the committed prefix.
		update.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>new: a</p><p>new: a</p><p>new: a</p>');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>b</p>');
	}
});
