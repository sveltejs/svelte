import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [show, disable, resolve] = target.querySelectorAll('button');
		show.click();
		await tick();
		assert.deepEqual(logs, [false, false, 'cleanup', 'abort']);

		// A separate batch runs the effect without reading `show` anymore.
		disable.click();
		await tick();
		assert.deepEqual(logs.splice(0), [false, false, 'cleanup', 'abort', 'disabled']);

		resolve.click();
		await tick();
		assert.equal(target.querySelector('p')?.textContent, 'ready');
		assert.deepEqual(logs, []);
	}
});
