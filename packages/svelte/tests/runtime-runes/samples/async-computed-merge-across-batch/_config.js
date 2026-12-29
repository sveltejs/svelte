import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target }) {
		await tick();
		const [a, unrelated, b, c, read, resolve_a, resolve_b] = target.querySelectorAll('button');
		const [output, eager] = target.querySelectorAll('output');

		a.click();
		await tick();
		unrelated.click();
		await tick();
		b.click();
		await tick();
		c.click();
		await tick();

		// C merges into A (both write x). Looking past the unrelated batch,
		// B is now the last writer of d, so an eager read sees 2, not C's 10.
		assert.htmlEqual(eager.innerHTML, '2');

		// An independent batch still sees the committed value.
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
