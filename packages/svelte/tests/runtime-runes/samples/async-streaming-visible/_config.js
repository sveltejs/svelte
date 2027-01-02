import { tick } from 'svelte';
import { test } from '../../test';

// Updating visible content must still be independent of a pending branch that reads it.
export default test({
	async test({ assert, target }) {
		const [show, increment, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		show.click();
		await tick();
		increment.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '1');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '1');
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '1 <p>1</p>');
	}
});
