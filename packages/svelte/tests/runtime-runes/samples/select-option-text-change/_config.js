import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [single, multiple, one_way, labelled] = target.querySelectorAll('select');
		const [change_sizes, change_stock] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		/** @param {HTMLSelectElement} select */
		const selected = (select) => Array.from(select.selectedOptions, (option) => option.value);

		assert.deepEqual(selected(single), ['medium']);
		assert.deepEqual(selected(multiple), ['medium']);
		assert.deepEqual(selected(one_way), ['medium']);

		// the options are updated in place, i.e. only their text changes
		change_sizes.click();
		await tick();

		assert.deepEqual(selected(single), ['medium']);
		assert.deepEqual(selected(multiple), ['medium']);
		assert.deepEqual(selected(one_way), ['medium']);
		assert.htmlEqual(output.innerHTML, 'medium medium');

		labelled.value = 'b';
		change_stock.click();
		await tick();

		assert.equal(labelled.options[1].textContent, 'b (2 left)');
		assert.deepEqual(selected(labelled), ['b']);
	}
});
