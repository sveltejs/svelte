import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, raf }) {
		const [hide, hide_nested, hide_unguarded, hide_restored, reverse, remove, bring_back] =
			target.querySelectorAll('button');
		const [outro, nested, restored, unguarded, animation, reversal] =
			target.querySelectorAll('output');

		flushSync(() => hide.click());
		assert.htmlEqual(outro.innerHTML, '<p>out failed</p>');

		// the boundary leaves along with the branch, so neither may stay behind, even
		// though failing cuts short the outro of a sibling that the branch waits for
		flushSync(() => hide_nested.click());
		await Promise.resolve();
		assert.htmlEqual(nested.innerHTML, '');

		// the branch comes back while leaving, so the sibling outro cut short must not remove it
		flushSync(() => hide_restored.click());
		await Promise.resolve();
		assert.htmlEqual(restored.innerHTML, '<div><p>out failed</p></div>');

		// without a boundary the error is thrown, but the element still goes
		assert.throws(() => flushSync(() => hide_unguarded.click()), 'out failed');
		assert.htmlEqual(unguarded.innerHTML, '');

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
	}
});
