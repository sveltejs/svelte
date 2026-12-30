import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate'],

	async test({ assert, target }) {
		await new Promise((r) => setTimeout(r));
		await tick();

		const details = /** @type {HTMLDetailsElement} */ (target.querySelector('details'));
		const p = target.querySelector('p');

		assert.htmlEqual(p?.innerHTML ?? '', 'false false 0');

		details.open = true;
		details.dispatchEvent(new Event('toggle'));
		flushSync();

		assert.htmlEqual(p?.innerHTML ?? '', 'true true 1');
	}
});
