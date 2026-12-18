import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, window }) {
		await tick();
		const [rename] = target.querySelectorAll('button');
		assert.equal(window.document.title, 'Page');
		flushSync(() => rename.click());
		assert.equal(window.document.title, 'Page!');
	}
});
