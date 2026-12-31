import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();
		const [add, resolve] = target.querySelectorAll('button');

		add.click();
		await tick();

		// `c` is pending offscreen at the index `a` still has
		target.querySelectorAll('input')[1].click();
		await tick();

		resolve.click();
		await tick();
		await tick();

		assert.deepEqual(
			Array.from(target.querySelectorAll('p'), (p) =>
				/** @type {string} */ (p.textContent).replace(/\s+/g, ' ').trim()
			),
			['c: x', 'a: y', 'b:']
		);
	}
});
