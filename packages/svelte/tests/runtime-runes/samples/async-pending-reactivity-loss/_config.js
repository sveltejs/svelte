import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: { dev: true },
	async test({ assert, target, warnings }) {
		await tick();
		const [select, clear] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		select.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'preview');

		clear.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '');
		assert.deepEqual(warnings, []);
	}
});
