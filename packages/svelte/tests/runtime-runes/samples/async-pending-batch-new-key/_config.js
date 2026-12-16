import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();

		const [output] = target.querySelectorAll('output');
		const [add, increment, resolve] = target.querySelectorAll('button');

		add.click();
		await tick();

		// an unrelated batch commits while the batch that added `x`, `y` and `toString` is still pending
		increment.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p></p><p>1 false []</p>');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>xy</p><p>1 true ["toString","x","y"]</p>');
	}
});
