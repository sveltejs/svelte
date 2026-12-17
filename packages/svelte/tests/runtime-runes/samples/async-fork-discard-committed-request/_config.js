import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [start, preview, later, discard, resolve] = target.querySelectorAll('button');
		start.click();
		await tick();

		// Only the fork subscribes, but the UI awaits both global runs, one started
		// before the speculative connection and one after it.
		preview.click();
		later.click();
		await tick();
		discard.click();
		await tick();
		assert.deepEqual(logs, ['abort 1', 'abort 1']);

		resolve.click();
		await tick();
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, 'ok ok');
	}
});
