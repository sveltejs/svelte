import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	compileOptions: { dev: true },
	async test({ assert, target }) {
		await tick();
		const [duplicate, a, b] = target.querySelectorAll('button');

		// The list is briefly ['b', 'b'] before the async derived resolves to 'a'.
		b.click();
		await tick();
		assert.equal(target.querySelectorAll('button')[1], b);
		assert.equal(target.querySelectorAll('button')[2], a);

		// The async result stays 'a', so the duplicate is real.
		duplicate.click();
		await tick();
		assert.include(target.innerHTML, 'each_key_duplicate');
	}
});
