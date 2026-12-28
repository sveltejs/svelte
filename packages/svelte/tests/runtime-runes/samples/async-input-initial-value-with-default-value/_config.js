import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		await tick();
		const [input] = target.querySelectorAll('input');
		const [button] = target.querySelectorAll('button');
		assert.equal(input.value, 'saved');

		button.click();
		await tick();
		assert.equal(input.value, 'saved');
		assert.equal(input.defaultValue, 'changed');
	}
});
