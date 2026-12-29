import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		await tick();
		assert.htmlEqual(output.innerHTML, '<span data-name="a"></span>');
		assert.deepEqual(logs.splice(0), ['a a']);

		button.click();
		await tick();

		// The new owner fills the portal that the old one cleared, so its content remains
		assert.htmlEqual(output.innerHTML, '<span data-name="b">b</span>');
		// (sync and async mode run these in a different order)
		assert.deepEqual(logs.splice(0).sort(), ['b b', 'mount b']);
	}
});
