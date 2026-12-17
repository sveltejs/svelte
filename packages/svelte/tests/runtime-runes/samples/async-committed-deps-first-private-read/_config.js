import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [wait, show, peek, update, resolve] = target.querySelectorAll('button');
		wait.click();
		await tick();

		// The template reconnects private runs already computed by an untracked read.
		show.click();
		await tick();
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '10 10 10');
		assert.deepEqual(logs.splice(0), [10]);

		peek.click();
		await tick();
		assert.deepEqual(logs.splice(0), [20, 20, 20, 20, 21, 21, 21, 21]);

		update.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '11 11 11');
		assert.deepEqual(logs.splice(0), [11]);

		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '21 21 21');
		assert.equal(logs.at(-1), 21);
	}
});
