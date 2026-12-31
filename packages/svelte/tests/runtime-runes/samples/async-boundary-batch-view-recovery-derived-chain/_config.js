import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		await tick();
		const [run, finish, update] = target.querySelectorAll('button');
		const output = () => target.querySelector('output')?.textContent;

		run.click();
		await tick();
		const pending = output();

		finish.click();
		await tick();
		const settled = output();

		update.click();
		await tick();
		assert.deepEqual([pending, settled, output()], ['HELLO', 'HELLO', 'UPDATED']);
		// The second boundary must report its error without retrying.
		assert.deepEqual(logs, ['UNRELATED', 'unrelated']);
	}
});
