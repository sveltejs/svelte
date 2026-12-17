import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [send, append, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		for (const button of [send, append, append]) {
			button.click();
			await tick();
		}

		assert.htmlEqual(output.innerHTML, '');

		for (const text of ['a', 'aa', 'aaa']) {
			resolve.click();
			await tick();
			assert.htmlEqual(output.innerHTML, `<p>${text} ${text}</p>`);
		}
	}
});
