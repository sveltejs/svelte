import { test } from '../../test';
import { flushSync } from 'svelte';

export default test({
	intro: false,
	test({ assert, target, raf }) {
		raf.tick(0);
		const [button] = target.querySelectorAll('button');
		const [first] = target.querySelectorAll('div');
		assert.equal(first.style.opacity, '');

		button.click();
		flushSync();
		raf.tick(0);
		const [second] = target.querySelectorAll('div');
		assert.equal(second.style.opacity, '0');
		raf.tick(100);
		assert.equal(second.style.opacity, '');
	}
});
