import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		target.querySelector('button')?.click();
		flushSync();

		// `a` is still transitioning out while `b` takes its index
		target.querySelectorAll('input')[3].click();
		flushSync();

		assert.deepEqual(
			Array.from(target.querySelectorAll('p'), (p) => /** @type {string} */ (p.textContent).trim()),
			['a: x', 'b: y']
		);
	}
});
