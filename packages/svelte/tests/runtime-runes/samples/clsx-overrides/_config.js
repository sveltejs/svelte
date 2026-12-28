import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	html: `
		<div class="foo"></div>
		<div class="foo bar"></div>
		<div></div>
		<div></div>
		<div class="barn bar"></div>
		<button class="foo">reset</button>
	`,
	async test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		button.click();
		await tick();
		assert.equal(button.className, 'foo bar');
	}
});
