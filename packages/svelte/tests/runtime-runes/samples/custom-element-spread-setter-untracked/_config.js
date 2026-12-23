import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	test({ assert, target }) {
		const element = /** @type {HTMLElement} */ (target.querySelector('render-callback-element'));
		const output = /** @type {HTMLOutputElement} */ (target.querySelector('output'));
		const button = /** @type {HTMLButtonElement} */ (target.querySelector('button'));

		assert.equal(element.textContent, 'first');
		assert.equal(output.textContent, '1');

		flushSync(() => button.click());

		assert.equal(element.textContent, 'second');
		assert.equal(output.textContent, '2');
	}
});
