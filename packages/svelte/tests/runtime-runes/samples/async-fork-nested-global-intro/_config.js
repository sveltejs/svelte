import { tick } from 'svelte';
import { test } from '../../test';

// Resuming the inner branch on commit must not also play its deferred initial intro.
export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [fork, reveal, commit] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		fork.click();
		await tick();
		reveal.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<section></section>');
		assert.deepEqual(logs, []);

		commit.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<section><p>inner</p></section>');
		assert.deepEqual(logs, ['introstart']);
	}
});
