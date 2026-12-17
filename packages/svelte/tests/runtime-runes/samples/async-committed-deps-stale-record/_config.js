import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [start, wait, peek, resolve, current, previous, finish] =
			target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		start.click();
		await tick();
		wait.click();
		await tick();
		peek.click();
		assert.htmlEqual(output.innerHTML, 'initial: 10');
		assert.deepEqual(logs, [['current', 20]]);

		// Even a dependency reached through another derived should disconnect now.
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'current: 20');
		assert.deepEqual(logs, [['current', 20], 'disconnected']);

		// Rebuilding the edges must not restore `previous` from the unrelated batch's
		// saved run. Changing it should leave the cached object alone.
		current.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'current: 21');
		previous.click();
		assert.deepEqual(logs, [['current', 20], 'disconnected', true]);

		finish.click();
		await tick();
	}
});
