import { tick } from 'svelte';
import { test } from '../../test';

// The eager run keeps the child, but another batch replaces it before the first one commits, so the first one
// destroys it after all. The teardown sees the earlier write to `other`, not the one that an effect makes afterwards
export default test({
	mode: ['client'],
	skip_no_async: true,

	async test({ assert, target, logs }) {
		await tick();
		const [increment, hide, resolve] = target.querySelectorAll('button');

		increment.click();
		await tick();
		hide.click();
		await tick();
		assert.deepEqual(logs, []);

		resolve.click();
		await tick();
		await tick();
		assert.equal(target.querySelector('p'), null);
		assert.equal(target.querySelector('i')?.textContent, 'done');
		assert.deepEqual(logs, ['other=1']);
	}
});
