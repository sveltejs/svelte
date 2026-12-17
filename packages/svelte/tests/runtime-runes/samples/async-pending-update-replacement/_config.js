import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [send, replace, edit_original, edit] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		for (const button of [send, replace, edit_original, edit]) {
			button.click();
			await tick();
		}

		assert.deepEqual(logs, ['a', 'b', 'ax', 'bx']);
		assert.htmlEqual(output.innerHTML, '<p>bx bx</p>');
	}
});
