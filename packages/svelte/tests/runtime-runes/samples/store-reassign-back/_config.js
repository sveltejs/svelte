import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [swap, toggle, change, increment] = target.querySelectorAll('button');
		const [p] = target.querySelectorAll('p');
		const click = (/** @type {HTMLElement} */ button) => flushSync(() => button.click());

		assert.htmlEqual(p.innerHTML, '1');

		// switch to another store and back before `$store` is read again
		click(swap);
		click(increment);
		assert.htmlEqual(p.innerHTML, '2');

		// same, but across separate updates while `$store` is not displayed
		click(toggle);
		click(change);
		click(increment);
		click(change);
		click(toggle);
		assert.htmlEqual(p.innerHTML, '3');

		click(increment);
		assert.htmlEqual(p.innerHTML, '4');
	}
});
