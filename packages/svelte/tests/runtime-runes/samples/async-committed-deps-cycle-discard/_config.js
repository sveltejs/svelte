import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [fork, hide] = target.querySelectorAll('button');
		fork.click();
		await tick();
		assert.deepEqual(logs, ['fork']);

		// The discarded a -> b edge must not keep the displayed b -> a run alive.
		hide.click();
		await tick();
		assert.equal(target.querySelector('output'), null);
		assert.deepEqual(logs, ['fork', 'displayed']);
	}
});
