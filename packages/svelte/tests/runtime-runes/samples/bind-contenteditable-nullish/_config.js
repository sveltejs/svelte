import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [text, html, inner] = target.querySelectorAll('div');
		const [output] = target.querySelectorAll('output');
		const [button] = target.querySelectorAll('button');

		assert.equal(text.textContent, 'hello');
		assert.equal(html.innerHTML, '<b>hello</b>');
		assert.equal(inner.innerText, 'hello');

		button.click();
		await tick();

		assert.equal(text.textContent, '');
		assert.equal(html.innerHTML, '');
		assert.equal(inner.innerText, '');
		assert.equal(output.textContent, 'null undefined undefined');
	}
});
