import { tick } from 'svelte';
import { test } from '../../test';

// Async work of a fork that isn't committed must not show up in `$effect.pending()`,
// but once the fork is committed, the work that is still in flight must
export default test({
	mode: ['client'],
	async test({ assert, target }) {
		const [fork, commit, discard, resolve] = target.querySelectorAll('button');

		resolve.click();
		await tick();

		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '<p>0</p><p>pending: 0</p>');

		// pending in the fork, then discarded
		fork.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>0</p><p>pending: 0</p>');
		discard.click();
		await tick();
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>0</p><p>pending: 0</p>');

		// pending in the fork, committed while still pending
		fork.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>0</p><p>pending: 0</p>');
		commit.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>0</p><p>pending: 1</p>');
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>1</p><p>pending: 0</p>');

		// resolved in the fork, then committed
		fork.click();
		await tick();
		resolve.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>1</p><p>pending: 0</p>');
		commit.click();
		await tick();
		assert.htmlEqual(output.innerHTML, '<p>2</p><p>pending: 0</p>');
	}
});
