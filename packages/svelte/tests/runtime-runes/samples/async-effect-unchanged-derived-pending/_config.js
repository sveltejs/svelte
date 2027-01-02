import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		await tick();
		assert.deepEqual(logs, ['effect']);

		const [wait, kick] = target.querySelectorAll('button');
		kick.click();
		await tick();
		assert.deepEqual(logs, ['effect', 'effect']);

		wait.click();
		await tick();
		assert.deepEqual(logs, ['effect', 'effect']);

		kick.click();
		await tick();
		assert.deepEqual(logs, ['effect', 'effect', 'effect']);
	}
});
