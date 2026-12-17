import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const root = /** @type {ShadowRoot} */ (target.querySelector('div')?.shadowRoot);
		const [shift] = root.querySelectorAll('button');
		const [output] = root.querySelectorAll('output');

		shift.click();
		await tick();

		const [input] = root.querySelectorAll('input');

		input.focus();
		await tick();
		assert.equal(output.textContent, 'true');

		input.value = '1';
		input.dispatchEvent(new InputEvent('input', { bubbles: true }));
		await tick();

		input.value = '12';
		input.dispatchEvent(new InputEvent('input', { bubbles: true }));
		await tick();

		// resolving the update for '1' must not overwrite what the user has typed since
		shift.click();
		await tick();
		assert.htmlEqual(root.querySelector('p')?.outerHTML ?? '', '<p>1</p>');
		assert.equal(input.value, '12');

		input.blur();
		await tick();
		assert.equal(output.textContent, 'false');
	}
});
