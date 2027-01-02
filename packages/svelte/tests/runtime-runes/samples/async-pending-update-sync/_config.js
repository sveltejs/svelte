import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [open, details, reset] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		for (const button of [open, details, reset]) {
			button.click();
			await tick();
		}

		assert.htmlEqual(output.innerHTML, '1');
	}
});
