import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();
		const [update, clear] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		update.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>b</p><p>a</p><p>b</p>');

		clear.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>a</p><p>a</p><p>a</p>');

		// The derived recovers to its previous value, but the reader displayed the fallback.
		update.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>b</p><p>a</p><p>b</p>');
	}
});
