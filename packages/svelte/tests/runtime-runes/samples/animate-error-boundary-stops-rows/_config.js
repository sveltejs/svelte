import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, raf }) {
		const [reverse, report] = target.querySelectorAll('button');
		const [list, ticks] = target.querySelectorAll('output');

		for (const div of list.querySelectorAll('div')) {
			div.getBoundingClientRect = function () {
				// @ts-expect-error
				const top = [...this.parentNode.children].indexOf(this) * 10;
				return /** @type {DOMRect} */ ({ left: 0, right: 10, top, bottom: top + 10 });
			};
		}

		// row 2 starts its animation before row 1's `animate:` function throws, and the
		// boundary removes both rows, which must stop the animation that already started
		flushSync(() => reverse.click());
		await Promise.resolve();
		flushSync();
		assert.htmlEqual(list.innerHTML, '<p>move failed</p>');

		raf.tick(100);
		raf.tick(600);
		flushSync(() => report.click());
		assert.htmlEqual(ticks.innerHTML, '0');
	}
});
