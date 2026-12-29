import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],

	async test({ assert, target }) {
		await tick();
		const [input] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		// the handler is declared after `bind:checked`, so it must see the new value
		flushSync(() => input.click());

		assert.equal(output.innerHTML, 'true');
	}
});
