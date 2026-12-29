import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();
		const [start, navigate, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		start.click();
		await tick();
		// the teardown writes state that the pending batch wrote too, so their batches merge
		navigate.click();
		await tick();

		assert.deepEqual(logs, ['mount inline']);
		assert.include(output.textContent, 'mounted: true');
		assert.include(output.textContent, 'idle');

		resolve.click();
		await tick();
		await tick();
		assert.htmlEqual(output.innerHTML, 'inline <p>mounted: true</p><p>loaded</p>');
		assert.deepEqual(logs, ['mount inline']);
	}
});
