import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target }) {
		await new Promise((r) => setTimeout(r, 20));
		await tick();

		const [run, update] = target.querySelectorAll('button');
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
	}
});
