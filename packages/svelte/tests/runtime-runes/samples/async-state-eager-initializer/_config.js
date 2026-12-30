import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [navigate, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '');

		navigate.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>a</p>');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>b</p>');
	}
});
