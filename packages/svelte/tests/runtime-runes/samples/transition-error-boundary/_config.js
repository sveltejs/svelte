import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target }) {
		const [hide, hide_nested, hide_unguarded, reverse] = target.querySelectorAll('button');
		const [outro, nested, unguarded, animation] = target.querySelectorAll('output');

		flushSync(() => hide.click());
		assert.htmlEqual(outro.innerHTML, '<p>out failed</p>');

		// the boundary leaves along with the branch, so neither may stay behind
		flushSync(() => hide_nested.click());
		assert.htmlEqual(nested.innerHTML, '');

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
	}
});
