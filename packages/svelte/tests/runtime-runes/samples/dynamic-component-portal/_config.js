import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		await tick();
		assert.htmlEqual(output.innerHTML, '<span></span>');

		button.click();
		await tick();

		assert.htmlEqual(output.innerHTML, 'new page');
		// The outgoing layout cleared its portal. Only the inline page should mount.
		assert.deepEqual(logs.splice(0), ['mount']);
	}
});
