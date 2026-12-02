import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, raf }) {
		const [toggle, same] = target.querySelectorAll('button');
		const [original] = target.querySelectorAll('output');
		raf.tick(200);

		flushSync(() => same.click());
		assert.deepEqual([...target.querySelectorAll('output')], [original]);
		flushSync(() => toggle.click());
		assert.equal(target.querySelectorAll('output').length, 2);
		raf.tick(220);

		// Selecting an outroing tuple must reuse its branch and cancel the outro.
		flushSync(() => toggle.click());
		raf.tick(500);
		assert.deepEqual([...target.querySelectorAll('output')], [original]);

		// Once destroyed, a tuple must get a fresh branch when selected again.
		flushSync(() => toggle.click());
		raf.tick(700);
		assert.notEqual(target.querySelector('output'), original);
		flushSync(() => toggle.click());
		raf.tick(900);
		assert.equal(target.querySelectorAll('output').length, 1);
		assert.notEqual(target.querySelector('output'), original);
	}
});
