import { tick } from 'svelte';
import { test } from '../../test';

// The async block finishes hydrating after the batch has started. Later insertions
// must still be inside the range removed when the outer branch is destroyed.
export default test({
	mode: ['hydrate'],
	async test({ assert, target }) {
		const [show, hide] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		await tick();
		show.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>inner</p>');

		hide.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '');
	}
});
