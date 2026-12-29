import { tick } from 'svelte';
import { test } from '../../test';

// a teardown changes the list after the `{#each}` has run, but before it is committed
export default test({
	async test({ assert, target }) {
		const [reset, keep_item, new_item, reset_empty, keep_fallback] =
			target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		keep_item.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>1 new</p>');

		reset.click();
		await tick();
		new_item.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>3 new</p>');

		reset_empty.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<s></s><p>empty old</p>');
		keep_fallback.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>empty new</p>');
	}
});
