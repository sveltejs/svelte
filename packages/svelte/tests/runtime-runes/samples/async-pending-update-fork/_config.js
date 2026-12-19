import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [show, preload, edit, discard, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		for (const button of [show, preload, edit, discard, resolve]) {
			button.click();
			await tick();
		}

		assert.htmlEqual(output.innerHTML, 'a');
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'aa');
	}
});
