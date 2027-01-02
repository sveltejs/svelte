import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [form] = target.querySelectorAll('form');
		const [input] = target.querySelectorAll('input');
		const [set, clear] = target.querySelectorAll('button');
		const values = () =>
			Array.from(form.elements, (el) => /** @type {HTMLInputElement} */ (el).value);

		assert.deepEqual(values(), ['', '', 'on', 'current', 'current']);

		// Clearing the server-rendered default must not invalidate the cached value.
		input.value = 'edited';
		flushSync(() => set.click());
		assert.equal(input.value, 'edited');
		assert.deepEqual(values(), ['initial', 'initial', 'initial', 'current', 'current']);
		flushSync(() => clear.click());
		assert.deepEqual(values(), ['', '', 'on', 'current', 'current']);
		form.reset();
		assert.deepEqual(values(), ['', '', 'on', '', '']);
	}
});
