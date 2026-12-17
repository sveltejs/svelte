import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [hold, load, peek, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		hold.click();
		await tick();
		load.click();
		await tick();
		assert.deepEqual(logs, [20]);

		// The peek sees index 0 but the loading batch still sees index 1.
		peek.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '10');
		assert.deepEqual(logs, [20]);

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '30');
	}
});
