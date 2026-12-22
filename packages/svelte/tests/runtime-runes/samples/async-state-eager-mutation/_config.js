import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: { dev: true },
	async test({ assert, target }) {
		await tick();
		const [start, mutate] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// Force a speculative read by keeping an unrelated batch open.
		start.click();
		await tick();
		mutate.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>state_unsafe_mutation</p><p>0</p>');
	}
});
