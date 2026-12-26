import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, raf, target }) {
		const [show, reverse] = target.querySelectorAll('button');

		flushSync(() => show.click());
		raf.tick(1000);

		const [div] = target.querySelectorAll('div');
		Object.defineProperty(div, 'offsetWidth', { configurable: true, value: 240 });

		flushSync(() => reverse.click());
		raf.tick(1500);

		assert.equal(div.getAttribute('x'), '240:0.5');
	}
});
