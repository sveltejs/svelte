import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	ssrHtml: '<output>42:0</output>',
	async test({ assert, target }) {
		await tick();
		const [output] = target.querySelectorAll('output');
		assert.exists(output);
		assert.htmlEqual(output.innerHTML, '42:43');
	}
});
