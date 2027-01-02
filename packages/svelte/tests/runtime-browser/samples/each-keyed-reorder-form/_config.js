import { flushSync } from 'svelte';
import { test, ok } from '../../assert';

export default test({
	test({ assert, target }) {
		const button = target.querySelector('button');
		const inputs = target.querySelectorAll('input:not([name])');
		ok(button && inputs[2] instanceof HTMLInputElement);
		inputs[2].focus();
		flushSync(() => button.click());

		assert.equal(target.querySelector('form')?.textContent, '3');
		assert.equal(target.querySelector('input:not([name])'), inputs[2]);
		assert.equal(document.activeElement, inputs[2]);
	}
});
