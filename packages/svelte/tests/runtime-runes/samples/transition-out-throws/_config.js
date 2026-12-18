import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, raf }) {
		const [hide, remove, count, remount, clear] = target.querySelectorAll('button');
		const [branch, list, unmounted, fallback, boundary] = target.querySelectorAll('output');

		// without a boundary the error is still thrown, but the element leaves as if it had no outro
		assert.throws(() => flushSync(() => hide.click()), 'out failed');
		assert.htmlEqual(branch.innerHTML, '');

		// a throwing row doesn't stop the other rows from leaving, with or without an outro
		assert.throws(() => flushSync(() => remove.click()), 'out failed');
		raf.tick(50);
		raf.tick(150);
		flushSync(() => count.click());
		assert.htmlEqual(list.innerHTML, '<p>3: 1</p>');

		// `unmount` still rejects with the error
		flushSync(() => remount.click());
		await Promise.resolve();
		flushSync();
		assert.htmlEqual(unmounted.innerHTML, 'out failed');
		assert.htmlEqual(target.querySelector('div')?.innerHTML ?? '', '');

		// `{:else}` still shows
		assert.throws(() => flushSync(() => clear.click()), 'out failed');
		assert.htmlEqual(fallback.innerHTML, '<p>empty</p>');

		// `reset()` still renders the content
		flushSync(() => boundary.querySelector('button')?.click());
		assert.htmlEqual(boundary.innerHTML, '<button>retry</button>');
		flushSync(() => boundary.querySelector('button')?.click());
		assert.htmlEqual(boundary.innerHTML, '<button>loaded</button>');
	}
});
