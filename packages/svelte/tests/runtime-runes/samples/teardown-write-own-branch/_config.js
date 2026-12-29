import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [output] = target.querySelectorAll('output');

		await tick();
		// The attachment in the new branch undoes the write of the teardown in the old one
		assert.htmlEqual(output.innerHTML, '<p>compact</p>');
	}
});
