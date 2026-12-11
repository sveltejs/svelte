import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, raf }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		raf.tick(150);
		const paragraphs = [...output.querySelectorAll('p')];

		button.click();
		await tick();
		// Neither replay an intro nor append the eagerly created replacement during the outro.
		const remaining = [...output.querySelectorAll('p')];
		assert.equal(remaining.length, paragraphs.length);
		remaining.forEach((p, i) => assert.equal(p, paragraphs[i]));
		assert.equal(
			output.textContent?.trim().replace(/\s+/g, ' '),
			'same key 1 changed key 1 global 1'
		);

		raf.tick(500);
		assert.htmlEqual(output.innerHTML, '');
	}
});
