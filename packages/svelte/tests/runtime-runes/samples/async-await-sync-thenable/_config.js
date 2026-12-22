import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();
		const [open, reject, close] = target.querySelectorAll('button');
		const [div] = target.querySelectorAll('div');

		assert.htmlEqual(div.innerHTML, '<p>cached</p><output>child</output>');
		close.click();
		await tick();
		assert.htmlEqual(div.innerHTML, '');

		for (const button of [open, reject]) {
			button.click();
			await tick();
			assert.htmlEqual(
				div.innerHTML,
				`<p>${button === open ? 'cached' : 'rejected'}</p><output>child</output>`
			);

			// Rerunning the block must preserve the caller's context too.
			(button === open ? reject : open).click();
			await tick();
			assert.htmlEqual(
				div.innerHTML,
				`<p>${button === open ? 'rejected' : 'cached'}</p><output>child</output>`
			);

			close.click();
			await tick();
			assert.htmlEqual(div.innerHTML, '');
		}
	}
});
