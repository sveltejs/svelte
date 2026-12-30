import { settled, tick } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: { dev: true },

	async test({ assert, target, warnings }) {
		await tick();
		await settled();
		const [output] = target.querySelectorAll('output');
		const [button] = target.querySelectorAll('button');
		assert.htmlEqual(output.innerHTML, 'true');
		assert.deepEqual(warnings, []);

		button.click();
		await tick();
		await settled();
		assert.htmlEqual(output.innerHTML, 'false');
	}
});
