import { flushSync } from 'svelte';
import { test } from '../../test';

/** @param {HTMLSelectElement} select */
const selected = (select) => [...select.options].map((option) => option.selected);

export default test({
	test({ assert, target }) {
		const [
			static_select,
			literal_select,
			spread_select,
			empty_select,
			default_select,
			dynamic_select
		] = target.querySelectorAll('select');
		const button = target.querySelector('button');

		// a static `multiple` is part of the template, so the parser sees it before the options
		assert.deepEqual(selected(static_select), [true, true, false]);
		assert.deepEqual(selected(literal_select), [true, true, false]);
		assert.deepEqual(selected(spread_select), [true, true, false]);
		assert.deepEqual(selected(dynamic_select), [true, true, false]);

		// an empty string still sets the attribute
		assert.equal(empty_select.multiple, true);
		assert.deepEqual(selected(empty_select), [true, true, false]);

		// `defaultValue` is applied after `multiple`, so it must still win
		assert.deepEqual(selected(default_select), [false, true, false]);

		button?.click();
		flushSync();

		assert.equal(dynamic_select.multiple, false);

		// dropping `multiple` collapses the selection, turning it back on restores it
		button?.click();
		flushSync();

		assert.deepEqual(selected(dynamic_select), [true, true, false]);
	}
});
