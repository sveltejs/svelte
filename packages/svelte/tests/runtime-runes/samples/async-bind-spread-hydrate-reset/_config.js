import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],

	before_test() {
		// change a server-rendered input before hydration, as a user could
		const edited = window.document.querySelectorAll('input')[2];
		if (edited) edited.checked = false;
	},

	async test({ assert, target, window }) {
		await tick();
		await tick();
		const [form] = target.querySelectorAll('form');
		const inputs = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');
		const checked = () => Array.from(inputs, (input) => input.checked);

		assert.deepEqual(checked(), [true, true, false, true]);
		assert.equal(output.innerHTML, 'true true false true');

		form.reset();
		await new Promise((resolve) => window.setTimeout(resolve));
		await tick();

		assert.deepEqual(checked(), [false, false, false, true]);
		assert.equal(output.innerHTML, 'false false false true');
	}
});
