import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [form] = target.querySelectorAll('form');
		const [input] = target.querySelectorAll('input');
		const [set, clear] = target.querySelectorAll('button');
		const unchanged = ['current', 'current', 'current', ''];
		const values = () =>
			Array.from(form.elements, (el) => /** @type {HTMLInputElement} */ (el).value);

		assert.deepEqual(values(), ['', '', 'on', ...unchanged]);

		// Clearing the server-rendered default must not invalidate the cached value.
		input.value = 'edited';
		flushSync(() => set.click());
		assert.equal(input.value, 'edited');
		assert.deepEqual(values(), ['initial', 'initial', 'initial', ...unchanged]);
		flushSync(() => clear.click());
		assert.deepEqual(values(), ['', '', 'on', ...unchanged]);
		form.reset();
		assert.deepEqual(values(), ['', '', 'on', '', '', '', '']);
	}
});
