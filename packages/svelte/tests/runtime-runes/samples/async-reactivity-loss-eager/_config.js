import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: { dev: true },
	async test({ assert, target, warnings }) {
		await tick();
		warnings.length = 0;
		const [increment] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		increment.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '1 lost');
		assert.equal(
			warnings[0],
			'Detected reactivity loss when reading `lost`. This happens when state is read in an async function after an earlier `await`'
		);
		assert.equal(warnings[1].name, 'traced at');
		assert.equal(warnings.length, 2);
	}
});
