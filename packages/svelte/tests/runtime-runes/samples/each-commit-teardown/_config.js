import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [page] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		page.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<span>odd</span><b>some</b><b>x1</b>');

		page.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<span>even</span><b>some</b><b>x2</b>');
	}
});
