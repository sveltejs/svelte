import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target }) {
		await tick();
		const [a, b, c, read, resolve_a, resolve_b] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		a.click();
		await tick();
		b.click();
		await tick();
		c.click();
		await tick();

		// C merges into A (both write x), skipping B. Neither B's nor C's
		// computed values should be visible to an independent batch yet.
		read.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>0/0/0</p><p>1:0</p><p>1:0</p>');

		resolve_a.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>2/0/10</p><p>1:10</p><p>1:10</p>');

		resolve_b.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>2/2/10</p><p>1:12</p><p>1:12</p>');
	}
});
