import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, instance }) {
		await tick();
		const [input] = target.querySelectorAll('input');
		input.focus();

		input.value = 'a';
		input.dispatchEvent(new InputEvent('input', { bubbles: true }));
		await tick();
		await tick();
		assert.equal(input.value, 'A');

		instance.resolve('a');
		await tick();
		await tick();
		assert.equal(input.value, 'A');

		instance.resolve('A');
		await tick();
		await tick();
		assert.equal(input.value, 'A');
		assert.htmlEqual(target.querySelector('p')?.outerHTML ?? '', '<p>A</p>');
	}
});
