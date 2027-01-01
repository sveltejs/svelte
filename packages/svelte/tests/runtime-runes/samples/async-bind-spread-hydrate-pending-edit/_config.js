import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	skip_initial_flushSync: true,

	before_test() {
		// change the server-rendered inputs before hydration, as a user could
		const [first, second] = window.document.querySelectorAll('input');
		if (!second) return;

		first.checked = true;
		second.checked = false;
	},

	async test({ assert, target, window }) {
		const [form] = target.querySelectorAll('form');
		const inputs = target.querySelectorAll('input');
		const checked = () => Array.from(inputs, (input) => input.checked);
		const submitted = () => Array.from(new FormData(form).keys());

		// the bound state is still being waited for
		assert.deepEqual(checked(), [true, false]);
		assert.deepEqual(submitted(), ['checked_by_user']);

		await new Promise((resolve) => window.setTimeout(resolve, 150));
		await tick();

		const [output] = target.querySelectorAll('output');
		assert.deepEqual(checked(), [true, false]);
		assert.deepEqual(submitted(), ['checked_by_user']);
		assert.equal(output.innerHTML, 'true false');
	}
});
