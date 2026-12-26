import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate'],

	async test({ assert, target, logs }) {
		await tick();

		const [increment, log] = target.querySelectorAll('button');
		const [select] = target.querySelectorAll('select');
		const [one, two] = target.querySelectorAll('option');

		assert.equal(one.textContent, '1');
		assert.equal(two.textContent, '2');

		// each expression runs once, although it is both the text and the value of its option
		log.click();

		increment.click();
		await tick();

		assert.equal(one.textContent, '3');
		assert.equal(two.textContent, '6');

		// the value keeps its type, rather than being read from the text
		select.selectedIndex = 1;
		select.dispatchEvent(new Event('change', { bubbles: true }));
		await tick();
		log.click();

		assert.deepEqual(logs, [1, 1, 1, 2, 2, 6]);
	}
});
