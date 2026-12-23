import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();
		const [toggle, same, resolve] = target.querySelectorAll('button');
		const [original] = target.querySelectorAll('output');
		assert.htmlEqual(original.innerHTML, 'ready');
		assert.deepEqual(logs, ['render']);

		toggle.click();
		await tick();
		assert.equal(target.querySelector('output'), original);
		assert.deepEqual(logs, ['render', 'render']);

		// Reuse the pending tuple's offscreen branch rather than rendering another one.
		same.click();
		await tick();
		assert.deepEqual(logs, ['render', 'render']);

		// The onscreen tuple is still alive even though it wasn't the last selected one.
		toggle.click();
		await tick();
		assert.equal(target.querySelector('output'), original);
		assert.deepEqual(logs, ['render', 'render']);

		resolve.click();
		await tick();
		assert.equal(target.querySelector('output'), original);
		assert.deepEqual(logs, ['render', 'render']);
	}
});
