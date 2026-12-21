import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	ssrHtml: '<button>increment</button><output>1 2 3</output>',

	async test({ assert, target }) {
		await tick();
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '1 2 3');

		button.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '2 2 3');
	}
});
