import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true
	},

	async test({ assert, target }) {
		await tick();

		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '15 10');

		button.click();
		await tick();

		assert.htmlEqual(output.innerHTML, '16 11');
	}
});
