import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	skip_no_async: true,
	async test({ assert, target, logs }) {
		const [inline, teleported, resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		await tick();
		inline.click();
		await tick();
		// This branch appears while the batch that replaces it is pending
		teleported.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<span></span>');

		resolve.click();
		await tick();
		await tick();
		assert.htmlEqual(output.innerHTML, 'inline');
		assert.deepEqual(logs.splice(0), ['mount inline']);
	}
});
