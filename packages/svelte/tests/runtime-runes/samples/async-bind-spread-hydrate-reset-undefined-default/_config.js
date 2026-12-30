import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],

	async test({ assert, target, window }) {
		await tick();
		await tick();
		const [form] = target.querySelectorAll('form');
		const inputs = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');
		const checked = () => Array.from(inputs, (input) => input.checked);

		assert.deepEqual(checked(), [true, true]);

		form.reset();
		await new Promise((resolve) => window.setTimeout(resolve));
		await tick();

		assert.deepEqual(checked(), [false, false]);
		assert.equal(output.innerHTML, 'false false');
		assert.equal(new FormData(form).get('spread_type'), null);
	}
});
