import { settled, tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();
		const [hide, show] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '<p>0</p><p>0</p>');

		hide.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>0</p><p>1</p>');

		// Cancel the pending removal. Both reads in the surviving branch must be up to date.
		show.click();
		await settled();
		assert.htmlEqual(output.innerHTML, '<p>1</p><p>1</p>');
	}
});
