import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [wait, peek, change, pending, displayed, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		wait.click();
		await tick();
		peek.click();
		assert.htmlEqual(output.innerHTML, '10');

		change.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '20');

		pending.click();
		await tick();
		peek.click();
		assert.deepEqual(logs, [30, 31]);

		// The second peek must preserve the new selection, not the initial one.
		displayed.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '21');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '31');
	}
});
