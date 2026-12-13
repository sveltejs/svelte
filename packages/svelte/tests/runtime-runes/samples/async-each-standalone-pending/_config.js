import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();
		const [add, reverse, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '<li>a</li>');

		add.click();
		await tick();
		reverse.click();
		await tick();

		assert.htmlEqual(output.innerHTML, '<li>a</li>');

		resolve.click();
		await tick();

		assert.htmlEqual(output.innerHTML, '<li>b</li><li>a</li>');
	}
});
