import { flushSync } from 'svelte';
import { test } from '../../test';

/** @param {HTMLSelectElement} select */
const selected = (select) => [...select.options].map((option) => option.selected);

export default test({
	test({ assert, target }) {
		const [
			literal_select,
			spread_select,
			empty_select,
			default_select,
			dynamic_select,
			expressions,
			empty_value,
			user_select,
			spread_single,
			single_default,
			undefined_multiple
		] = target.querySelectorAll('select');
		const [button] = target.querySelectorAll('button');

		assert.deepEqual(selected(literal_select), [true, true, false]);
		assert.deepEqual(selected(spread_select), [true, true, false]);
		assert.deepEqual(selected(dynamic_select), [true, true, false]);

		// an empty string still sets the attribute
		assert.equal(empty_select.multiple, true);
		assert.deepEqual(selected(empty_select), [true, true, false]);

		// `defaultValue` is applied after `multiple`, so it must still win
		assert.deepEqual(selected(default_select), [false, true, false]);

		assert.deepEqual(selected(expressions), [false, true, true]);
		assert.deepEqual(selected(empty_value), [false, false]);
		assert.equal(spread_single.multiple, false);
		assert.deepEqual(selected(spread_single), [false, true]);
		assert.deepEqual(selected(single_default), [false, true]);
		assert.equal(undefined_multiple.multiple, false);
		assert.deepEqual(selected(undefined_multiple), [true]);

		user_select.selectedIndex = 1;
		button.click();
		flushSync();

		assert.equal(user_select.multiple, true);
		assert.deepEqual(selected(user_select), [false, true]);
		assert.equal(dynamic_select.multiple, false);

		// Re-enabling multiple should preserve the current selection, not replay defaults.
		const single = selected(dynamic_select);
		button.click();
		flushSync();
		assert.equal(dynamic_select.multiple, true);
		assert.deepEqual(selected(dynamic_select), single);
	}
});
