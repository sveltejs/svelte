import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	test({ assert, target, logs }) {
		const [button, reset] = target.querySelectorAll('button');

		// Reverse the dependency and remove the last reader in the same batch.
		flushSync(() => button.click());
		assert.equal(target.querySelector('output'), null);

		flushSync(() => button.click());
		assert.deepEqual(logs.splice(0), [2, 1]);
		assert.equal(target.querySelector('output')?.textContent, '1 1');

		// A pre-effect can also remove the obsolete edge before commit prunes it.
		flushSync(() => reset.click());
		assert.deepEqual(logs, [2, 1]);
		assert.equal(target.querySelector('output')?.textContent, '1 1');
	}
});
