import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate'],

	before_test() {
		// change the server-rendered input before hydration, as a user could
		const [input] = window.document.querySelectorAll('input');
		if (input) input.checked = false;
	},

	async test({ assert, target, variant }) {
		await tick();
		await tick();
		const [input] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');
		const before = variant === 'dom';

		assert.equal(input.checked, before);
		assert.equal(output.innerHTML, `${before} `);

		flushSync(() => input.click());

		assert.equal(input.checked, !before);
		assert.equal(output.innerHTML, `${!before} ${!before}`);
	}
});
