import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, raf }) {
		const [
			hide,
			hide_nested,
			hide_unguarded,
			hide_restored,
			hide_failing_first,
			hide_cleanup,
			reverse,
			remove,
			bring_back,
			hide_again,
			hide_child
		] = target.querySelectorAll('button');
		const [
			outro,
			nested,
			restored,
			failing_first,
			cleanup,
			unguarded,
			animation,
			reversal,
			again,
			parent
		] = target.querySelectorAll('output');

		flushSync(() => hide.click());
		assert.htmlEqual(outro.innerHTML, '<p>out failed</p>');

		// the boundary leaves along with the branch, so neither may stay behind, even
		// though failing cuts short the outro of a sibling that the branch waits for
		flushSync(() => hide_nested.click());
		await Promise.resolve();
		assert.htmlEqual(nested.innerHTML, '');
		// @ts-expect-error
		assert.deepEqual(globalThis.nested_errors, ['out failed']);

		// the branch comes back while leaving, so the sibling outro cut short must not remove it
		flushSync(() => hide_restored.click());
		await Promise.resolve();
		assert.htmlEqual(restored.innerHTML, '<div><p>out failed</p></div>');

		// the failing outro comes first, so its sibling is destroyed before its own outro starts
		flushSync(() => hide_failing_first.click());
		await Promise.resolve();
		assert.htmlEqual(failing_first.innerHTML, '');
		// @ts-expect-error
		assert.deepEqual(globalThis.removed_outros, []);

		// only the `out:` function is guarded, not what runs once a branch has finished leaving
		assert.throws(() => flushSync(() => hide_cleanup.click()), 'cleanup failed');

		// without a boundary, the error is thrown
		assert.throws(() => flushSync(() => hide_unguarded.click()), 'out failed');

		for (const div of animation.querySelectorAll('div')) {
			// @ts-expect-error
			div.getBoundingClientRect = function () {
				// @ts-expect-error
				const top = [...this.parentNode.children].indexOf(this) * 10;
				return { left: 0, right: 10, top, bottom: top + 10 };
			};
		}

		flushSync(() => reverse.click());
		await Promise.resolve();
		flushSync();
		assert.htmlEqual(animation.innerHTML, '<p>animate failed</p>');

		// an outro turns back into an intro in the same update as another outro fails
		flushSync(() => remove.click());
		raf.tick(50);
		flushSync(() => bring_back.click());
		raf.tick(200);
		assert.htmlEqual(reversal.innerHTML, '<p>out failed for 3</p>');

		// the branch leaves again while the failed outro of its first exit has yet to let it go,
		// which must not cut short the second exit
		flushSync(() => hide_again.click());
		await Promise.resolve();
		await Promise.resolve();
		assert.equal(again.querySelector('p')?.textContent, 'extra');
		raf.tick(1000);
		assert.htmlEqual(again.innerHTML, '');

		// the same, but the branch leaves again with its parent
		flushSync(() => hide_child.click());
		await Promise.resolve();
		await Promise.resolve();
		assert.equal(parent.querySelector('section')?.textContent?.trim(), 'child');
		raf.tick(2000);
		assert.htmlEqual(parent.innerHTML, '');
	}
});
