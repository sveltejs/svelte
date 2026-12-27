import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target, window }) {
		const [min, max] = target.querySelectorAll('div');
		const [output] = target.querySelectorAll('output');

		assert.equal(min.scrollTop, 50);
		assert.equal(max.scrollTop, 150);
		assert.equal(output.textContent, '50, 150');

		max.scrollTop = 160;
		flushSync(() => max.dispatchEvent(new window.Event('scroll')));
		assert.equal(max.scrollTop, 100);
		assert.equal(output.textContent, '50, 100');
	}
});
