import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [wait, commit, peek, change, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '10');
		wait.click();
		await tick();
		commit.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '20');

		// Reading the pending value must not disconnect the displayed value.
		peek.click();
		assert.deepEqual(logs, [30]);
		change.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '21');
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '30');
	}
});
