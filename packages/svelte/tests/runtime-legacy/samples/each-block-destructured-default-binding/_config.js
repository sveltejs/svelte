import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: `
		<input />
		<input />
		<input />
		<p>Alice</p>
	`,
	ssrHtml: `
		<input value="" />
		<input value="hello" />
		<input value="Alice" />
		<p>Alice</p>
	`,

	test({ assert, component, target, window }) {
		const [input1, input2, input3] = target.querySelectorAll('input');
		assert.equal(input1.value, '');
		assert.equal(input2.value, 'hello');

		const inputEvent = new window.InputEvent('input');

		input2.value = 'world';
		input2.dispatchEvent(inputEvent);
		assert.equal(input2.value, 'world');
		assert.equal(component.array[1].value, 'world');

		input3.value = 'Bob';
		input3.dispatchEvent(inputEvent);
		flushSync();
		assert.equal(component.nested[0].item.name, 'Bob');
		assert.equal(target.querySelector('p')?.textContent, 'Bob');
	}
});
