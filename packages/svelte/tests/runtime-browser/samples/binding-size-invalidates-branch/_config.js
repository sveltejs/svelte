import { test } from '../../assert';

export default test({
	// the initial size removes the `{#if}` block, whose effects must not run after that
	async test({ assert, target }) {
		assert.equal(target.querySelector('output')?.textContent, '600');
		assert.equal(target.querySelectorAll('div').length, 1);
	}
});
