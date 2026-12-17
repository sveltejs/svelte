import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [fork, discard, toggle, commit] = target.querySelectorAll('button');
		fork.click();
		discard.click();
		await tick();
		assert.deepEqual(logs, ['fork']);

		// The discarded a -> b edge must not keep the displayed b -> a run alive.
		toggle.click();
		await tick();
		assert.equal(target.querySelector('output'), null);
		assert.deepEqual(logs.splice(0), ['fork', 'displayed']);

		// Reconnect through a fork that commits. If the last reader goes first,
		// discarding a different fork must still clean up the displayed run of a.
		commit.click();
		await tick();
		assert.equal(target.querySelector('output')?.textContent, '1');
		fork.click();
		toggle.click();
		await tick();
		discard.click();
		await tick();
		assert.deepEqual(logs.sort(), ['displayed', 'fork']);
	}
});
