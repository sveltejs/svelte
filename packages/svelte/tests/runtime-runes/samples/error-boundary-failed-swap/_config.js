import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	transformError: () => 'oops',

	async test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		await tick();
		assert.htmlEqual(output.innerHTML, 'a');

		button.click();
		await tick();
		assert.htmlEqual(output.innerHTML, 'b');

		// the children were not rendered again
		assert.deepEqual(logs, ['onerror']);
	}
});
