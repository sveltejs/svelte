import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate'],

	async test({ assert, target }) {
		await tick();
		const [input] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		// handlers must run in their declared order relative to `bind:checked`
		flushSync(() => input.click());

		assert.equal(output.innerHTML, 'before:false,after:true');
	}
});
