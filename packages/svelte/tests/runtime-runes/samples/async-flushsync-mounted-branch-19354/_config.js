import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await new Promise((r) => setTimeout(r, 20));
		await tick();

		const [run, update, run_retry] = target.querySelectorAll('button');
		run.click();
		await tick();
		await new Promise((r) => setTimeout(r, 20));
		await tick();

		const outputs = target.querySelectorAll('output');
		assert.equal(outputs.length, 1);
		assert.htmlEqual(outputs[0].innerHTML, '1');

		update.click();
		await tick();
		assert.htmlEqual(outputs[0].innerHTML, '2');

		run_retry.click();
		await tick();
		await new Promise((r) => setTimeout(r, 50));
		await tick();

		const [failed] = target.querySelectorAll('output[data-failed]');
		assert.equal(failed?.innerHTML, 'boom');
		assert.deepEqual(logs, ['onerror']);
	}
});
