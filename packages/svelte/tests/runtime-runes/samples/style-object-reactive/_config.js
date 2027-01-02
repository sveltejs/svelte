import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const obj = /** @type {HTMLElement} */ (target.querySelector('#obj'));
		const arr = /** @type {HTMLElement} */ (target.querySelector('#arr'));

		assert.equal(obj.style.color, 'red');
		assert.equal(arr.style.color, 'red');

		target.querySelector('#update')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		flushSync();

		assert.equal(obj.style.color, 'blue');
		assert.equal(arr.style.color, 'red');
		assert.equal(arr.style.fontWeight, 'bold');
	}
});
