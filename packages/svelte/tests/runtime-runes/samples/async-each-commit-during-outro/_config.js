import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target }) {
		await tick();
		const [reverse, hide, resolve, revive] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		const [div] = output.querySelectorAll('div');
		const original = '<p>0: old</p><p>1: fixed</p>';

		// Queue a reorder, then start an outro in a different batch.
		reverse.click();
		await tick();
		hide.click();
		await tick();
		assert.htmlEqual(div.innerHTML, `${original}<span>pending</span>`);

		// The stale reorder must be discarded, but the promise can still settle.
		resolve.click();
		await tick();
		assert.htmlEqual(div.innerHTML, `${original}<span>ready</span>`);

		revive.click();
		await tick();
		assert.equal(output.firstElementChild, div);
		assert.htmlEqual(div.innerHTML, '<p>0: fixed</p><p>1: new</p><span>ready</span>');
	}
});
