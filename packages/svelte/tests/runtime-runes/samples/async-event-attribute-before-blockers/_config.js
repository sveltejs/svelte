import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],

	async test({ assert, target, logs }) {
		const details = /** @type {HTMLDetailsElement} */ (target.querySelector('details'));

		// `bind:open` is still waiting for `open`, but the event must not be missed
		details.dispatchEvent(new Event('toggle'));
		assert.deepEqual(logs, ['toggle']);

		await new Promise((r) => setTimeout(r, 10));
		await tick();

		details.dispatchEvent(new Event('toggle'));
		assert.deepEqual(logs, ['toggle', 'toggle']);
	}
});
