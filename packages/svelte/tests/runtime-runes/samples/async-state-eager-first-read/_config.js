import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();
		const [show, a, b] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// The first read of id throws, and the fallback doesn't read it at all.
		show.click();
		await tick();
		assert.equal(output.textContent, 'hidden');

		a.click();
		await tick();
		assert.equal(output.textContent, 'a');

		b.click();
		await tick();
		assert.equal(output.textContent, 'b');
	}
});
