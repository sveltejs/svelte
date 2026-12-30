import { test } from '../../test';
import { flushSync } from 'svelte';

export default test({
	async test({ assert, target }) {
		const selects = target.querySelectorAll('select');
		const reset = /** @type {HTMLInputElement} */ (target.querySelector('input[type=reset]'));
		/** @param {string} name */
		const button = (name) => /** @type {HTMLButtonElement} */ (target.querySelector(`.${name}`));

		/** @param {HTMLSelectElement} select */
		const defaults = (select) =>
			[...select.options].filter((option) => option.defaultSelected).map((option) => option.value);
		/** @param {HTMLSelectElement} select */
		const selected = (select) =>
			[...select.options].filter((option) => option.selected).map((option) => option.value);
		/** @param {HTMLSelectElement} select @param {string} value */
		function choose(select, value) {
			for (const option of select.options) {
				option.selected = option.value === value;
			}
			select.dispatchEvent(new Event('change', { bubbles: true }));
		}
		async function form_reset() {
			reset.click();
			await Promise.resolve();
			flushSync();
		}
		for (const select of selects) {
			assert.deepEqual(defaults(select), ['a']);
			choose(select, 'c');
		}
		flushSync();

		let selected_removes = 0;
		for (const select of [selects[0], selects[1]]) {
			const option = select.options[1];
			const remove = option.removeAttribute;
			option.removeAttribute = function (name) {
				if (name === 'selected') selected_removes++;
				return remove.call(this, name);
			};
		}
		button('change-class').click();
		flushSync();
		assert.equal(selected_removes, 0);

		button('push').click();
		button('single').click();
		flushSync();
		for (const select of [selects[0], selects[1]]) {
			assert.deepEqual(defaults(select), ['a', 'b']);
			assert.deepEqual(selected(select), ['c']);
		}
		assert.deepEqual(defaults(selects[2]), ['b']);
		assert.deepEqual(selected(selects[2]), ['c']);
		await form_reset();
		for (const select of [selects[0], selects[1]]) assert.deepEqual(selected(select), ['a', 'b']);
		assert.deepEqual(selected(selects[2]), ['b']);

		for (const select of [selects[0], selects[1], selects[3]]) choose(select, 'c');
		button('remove').click();
		flushSync();
		assert.deepEqual(selected(selects[3]), ['c']);
		for (const select of [selects[0], selects[1]]) {
			assert.deepEqual(defaults(select), ['b']);
			assert.deepEqual(selected(select), ['c']);
		}
		await form_reset();
		assert.deepEqual(selected(selects[3]), ['b']);
		for (const select of [selects[0], selects[1]]) assert.deepEqual(selected(select), ['b']);

		for (const select of [selects[0], selects[1]]) choose(select, 'a');
		button('replace').click();
		flushSync();
		for (const select of [selects[0], selects[1]]) {
			assert.deepEqual(defaults(select), ['c']);
			assert.deepEqual(selected(select), ['a']);
		}
		await form_reset();
		for (const select of [selects[0], selects[1]]) assert.deepEqual(selected(select), ['c']);

		for (const select of [selects[0], selects[1]]) choose(select, 'b');
		button('index').click();
		flushSync();
		for (const select of [selects[0], selects[1]]) {
			assert.deepEqual(defaults(select), ['a']);
			assert.deepEqual(selected(select), ['b']);
		}
		await form_reset();
		for (const select of [selects[0], selects[1]]) assert.deepEqual(selected(select), ['a']);
	}
});
