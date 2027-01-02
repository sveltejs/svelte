import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	skip_no_async: true,
	async test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		await tick();
		const header = output.querySelector('header');
		assert.deepEqual(logs.splice(0), ['a a']);

		button.click();
		await tick();

		// one owner clears the slot and the next one fills it, so the element remains
		assert.equal(output.querySelector('header'), header);
		assert.htmlEqual(output.innerHTML, '<header title="b">b</header>');
		assert.deepEqual(logs, ['b b']);
	}
});
