import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();
		const [hide, show, update, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// A skips the branch, B selects it again. Both are still pending.
		hide.click();
		await tick();
		show.click();
		await tick();

		// C also writes `value` without changing `show`. It must inherit
		// B's selection and start loading before any of the batches commit.
		update.click();
		await tick();
		assert.deepEqual(logs, ['loading']);
		assert.htmlEqual(output.innerHTML, '0');

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'done');
	}
});
