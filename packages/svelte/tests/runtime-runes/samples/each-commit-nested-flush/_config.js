import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [leave] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// The outer commit must not undo the order already committed by flushSync.
		leave.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<b>a</b><b>c</b>');
	}
});
