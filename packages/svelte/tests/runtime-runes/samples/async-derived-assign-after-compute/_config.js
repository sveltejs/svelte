import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target }) {
		await tick();
		const [compute, override, read, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// The first batch has computed d = 1 but is still waiting on the gate.
		compute.click();
		await tick();
		override.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '0:0');

		// An independent batch sees neither write until they commit together.
		read.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '1:0');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '1:99');

		// A fresh read must still see the override, not the older computation.
		read.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '2:99');
	}
});
