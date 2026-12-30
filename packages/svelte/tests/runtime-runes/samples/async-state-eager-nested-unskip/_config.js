import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ target, assert }) {
		await tick();
		const [hide_inner, hide_outer, show_inner, show_outer] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		for (const button of [hide_inner, hide_outer]) {
			button.click();
			await tick();
			assert.htmlEqual(output.innerHTML, '<p>oa</p>');
		}

		// The inner update commits while the outer removal is still pending.
		show_inner.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>ob</p>');

		show_outer.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>ob</p>');
	}
});
