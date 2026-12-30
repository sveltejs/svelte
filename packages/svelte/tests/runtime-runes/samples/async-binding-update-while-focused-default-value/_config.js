import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [input] = target.querySelectorAll('input');
		input.focus();
		assert.equal(input.value, 'start');

		// the batch that copied `defaultValue` into state is still pending
		input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await tick();
		await tick();
		assert.htmlEqual(target.querySelector('p')?.outerHTML ?? '', '<p>empty</p>');
		assert.equal(input.value, '');
	}
});
