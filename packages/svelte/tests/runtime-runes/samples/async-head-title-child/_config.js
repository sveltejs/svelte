import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	skip_initial_flushSync: true,
	async test({ assert, window }) {
		assert.equal(window.document.title, 'Page');
		await tick();
		assert.equal(window.document.title, 'Page');
	}
});
