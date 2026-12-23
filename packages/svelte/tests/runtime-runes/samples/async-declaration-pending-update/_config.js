import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [increment] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// The first increment creates the branch, but render(0) never resolves.
		increment.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '');

		increment.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>1 1</p><p>1 1</p>');

		increment.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>2 2</p><p>2 2</p>');
	}
});
