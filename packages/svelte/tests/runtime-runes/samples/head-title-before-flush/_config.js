import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	skip_initial_flushSync: true,
	async test({ assert, target, window }) {
		const [hide] = target.querySelectorAll('button');
		assert.equal(window.document.title, 'Page');
		hide.click();
		await tick();
		assert.equal(window.document.head.querySelector('title'), null);
	}
});
