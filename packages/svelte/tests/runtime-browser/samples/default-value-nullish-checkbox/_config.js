import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	test({ assert, target }) {
		const form = /** @type {HTMLFormElement} */ (target.querySelector('form'));
		const [toggle, set] = target.querySelectorAll('button');

		const values = () => [...new FormData(form).values()].join();
		const expected = 'on,on,on,on,on';

		assert.equal(values(), expected);

		// undefined -> null
		flushSync(() => toggle.click());
		assert.equal(values(), expected);

		// null -> undefined
		flushSync(() => toggle.click());
		assert.equal(values(), expected);

		// the default of a checkbox is also its value
		flushSync(() => set.click());
		assert.equal(values(), 'default,default,default,default,on');

		flushSync(() => toggle.click());
		assert.equal(values(), expected);
	}
});
