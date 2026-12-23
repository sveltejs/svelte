import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [form] = target.querySelectorAll('form');
		const [output] = target.querySelectorAll('output');

		form.reset();
		await tick();
		assert.equal(output.textContent, '1');
	}
});
