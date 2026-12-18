import { flushSync, settled } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, window }) {
		const [preload, close, commit, reset] = target.querySelectorAll('button');
		const { document } = window;
		assert.equal(document.title, 'Details');
		flushSync(() => preload.click());
		flushSync(() => close.click());
		assert.equal(document.head.querySelector('title'), null);

		document.title = 'Host';
		commit.click();
		await settled();
		assert.equal(document.title, 'Details');
		flushSync(() => reset.click());
		assert.equal(document.title, 'Host');
	}
});
