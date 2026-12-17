import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();
		const [add, reverse, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '<b>a</b><i>a</i>');

		add.click();
		await tick();
		reverse.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<b>a</b><i>a</i>');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<b>b</b><b>a</b><i>b</i><i>a</i>');
	}
});
