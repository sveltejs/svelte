import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [a1, , , b2, a3, , , b4] = /** @type {NodeListOf<HTMLInputElement>} */ (
			target.querySelectorAll('input')
		);

		for (const input of [a1, b2, a3, b4]) {
			input.click();
			flushSync();
		}

		assert.deepEqual(
			Array.from(target.querySelectorAll('p'), (p) => /** @type {string} */ (p.textContent).trim()),
			['a', 'b', 'a', 'b']
		);
	}
});
