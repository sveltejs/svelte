import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [wait, update, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// First a pre-effect, then a user effect starts the next batch.
		for (const value of [10, 20]) {
			wait.click();
			await tick();
			assert.htmlEqual(output.innerHTML, String(value));
			assert.deepEqual(logs.splice(0), [value + 10]);

			update.click();
			await tick();
			assert.htmlEqual(output.innerHTML, String(value + 1));

			resolve.click();
			await tick();
			assert.htmlEqual(output.innerHTML, String(value + 10));
		}
	}
});
