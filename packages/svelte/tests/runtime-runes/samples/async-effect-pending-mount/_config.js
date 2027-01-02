import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [show, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		show.click();
		await tick();
		// The nested mount finished. The original boundary still has work.
		assert.htmlEqual(output.innerHTML, '1');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '0');
	}
});
