import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, window }) {
		const [rename, remove, b, c] = target.querySelectorAll('button');
		const { document } = window;

		assert.equal(document.title, 'A');
		flushSync(() => b.click());
		assert.equal(document.title, 'B');
		flushSync(() => rename.click());
		assert.equal(document.title, 'B');
		flushSync(() => c.click());
		assert.equal(document.title, 'C');
		flushSync(() => b.click());
		assert.equal(document.title, 'C');
		flushSync(() => c.click());
		assert.equal(document.title, 'A2');
		flushSync(() => remove.click());
		assert.equal(document.head.querySelector('title'), null);

		// A title supplied by the host page should survive a temporary override.
		document.title = 'Host';
		flushSync(() => b.click());
		assert.equal(document.title, 'B');
		flushSync(() => b.click());
		assert.equal(document.title, 'Host');

		// Cleanup must not overwrite a replacement supplied by the host.
		flushSync(() => b.click());
		const [title] = document.head.querySelectorAll('title');
		title.outerHTML = '<title>Replacement</title>';
		flushSync(() => b.click());
		assert.equal(document.title, 'Replacement');

		flushSync(() => b.click());
		document.head.querySelector('title')?.remove();
		flushSync(() => c.click());
		assert.equal(document.title, 'C');
	}
});
