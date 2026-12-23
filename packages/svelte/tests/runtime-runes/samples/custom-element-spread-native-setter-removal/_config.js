import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	test({ assert, target }) {
		const element = /** @type {HTMLElement} */ (target.querySelector('native-setter-element'));
		const button = /** @type {HTMLButtonElement} */ (target.querySelector('button'));

		assert.equal(element.getAttribute('tabindex'), '-1');

		flushSync(() => button.click());

		assert.equal(element.hasAttribute('tabindex'), false);
	}
});
