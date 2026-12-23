import { flushSync, settled } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		button.click();
		const first = settled();
		flushSync();

		// This update merges into the pending batch and mounts the attachment.
		button.click();
		await settled();
		assert.htmlEqual(output.innerHTML, 'ready');
		await first;
	}
});
