import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate'],
	async test({ assert, target, logs }) {
		const [go, resolve] = target.querySelectorAll('button');
		assert.deepEqual(logs.splice(0), ['pending 0:0']);

		flushSync(() => go.click());
		assert.equal(target.querySelector('p')?.textContent, '1');
		assert.equal(target.querySelector('span'), null);
		assert.equal(logs.filter((log) => log === 'effect end').length, 1);

		// The outer batch stays linked while the boundary is pending. Its rebase must
		// survive the nested flush and restart the expression after the effect returns.
		assert.deepEqual(logs.slice(-2), ['effect end', 'pending 1:1']);

		resolve.click();
		await tick();
		assert.equal(target.querySelector('span')?.textContent, '1:1');
	}
});
