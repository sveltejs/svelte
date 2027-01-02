import { tick } from 'svelte';
import { test } from '../../test';

// The effect that a fork's async work belongs to can be destroyed before the fork is committed.
// `$effect.pending()` must not count that work down without having counted it up
export default test({
	mode: ['client'],
	async test({ assert, target }) {
		const [hide_and_commit, resolve] = target.querySelectorAll('button');
		await tick();

		const p = /** @type {HTMLElement} */ (target.querySelector('p'));
		assert.equal(p.textContent, 'pending: 0');

		hide_and_commit.click();
		await tick();
		resolve.click();
		await tick();
		assert.equal(p.textContent, 'pending: 0');
	}
});
