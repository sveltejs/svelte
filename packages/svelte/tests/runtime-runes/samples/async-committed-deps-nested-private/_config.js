import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [wait, change, peek, update, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		wait.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '10');

		// The pre-effect starts a new batch, but its write doesn't affect `index`.
		change.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '20');
		peek.click();
		await tick();
		assert.deepEqual(logs, [30, 31]);

		update.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '21');
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '31');
	}
});
