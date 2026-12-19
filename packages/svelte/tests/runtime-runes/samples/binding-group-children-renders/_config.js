import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [a1, , , b2] = /** @type {NodeListOf<HTMLInputElement>} */ (
			target.querySelectorAll('input')
		);

		a1.click();
		flushSync();
		b2.click();
		flushSync();

		assert.deepEqual(
			Array.from(target.querySelectorAll('p'), (p) => /** @type {string} */ (p.textContent).trim()),
			['a', 'b']
		);
	}
});
