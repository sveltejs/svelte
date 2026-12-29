import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],

	before_test() {
		const [input] = window.document.querySelectorAll('input');
		if (!input) return;
		input.checked = false;
	},

	async test({ assert, target }) {
		await tick();
		await tick();
		const [input] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		assert.equal(input.checked, false);
		assert.equal(output.innerHTML, 'false ');

		flushSync(() => input.click());

		assert.equal(input.checked, true);
		assert.equal(output.innerHTML, 'true true');
	}
});
