import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],

	compileOptions: {
		dev: false
	},

	async test({ assert, target, errors }) {
		await new Promise((resolve) => setTimeout(resolve, 20));
		await tick();

		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.deepEqual(
			errors.filter((error) => error.includes('state_unsafe_mutation')),
			[]
		);
		assert.htmlEqual(output.innerHTML, '<div style="padding: 1px 2px; margin: 3px 4px;">1</div>');

		button.click();
		await tick();

		assert.htmlEqual(output.innerHTML, '<div style="padding: 1px 2px; margin: 3px 5px;">1</div>');
	}
});
