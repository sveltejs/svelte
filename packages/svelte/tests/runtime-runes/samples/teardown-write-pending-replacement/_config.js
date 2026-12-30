import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	skip_no_async: true,
	async test({ assert, target, logs }) {
		const [close, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		await tick();
		close.click();
		await tick();
		// The preview stays visible until its replacement is ready, so its effects have to run
		assert.htmlEqual(output.innerHTML, '<b>true</b>');
		assert.deepEqual(logs.splice(0), ['mount child', 'mount']);

		resolve.click();
		await tick();
		await tick();
		assert.htmlEqual(output.innerHTML, 'done');
		assert.deepEqual(logs.splice(0), ['destroy child', 'destroy']);
	}
});
