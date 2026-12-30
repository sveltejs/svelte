import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate'],

	async test({ assert, target, logs }) {
		await tick();

		const [increment, log_calls, log_selected] = target.querySelectorAll('button');
		const [select] = target.querySelectorAll('select');
		const [one, two, three, random] = target.querySelectorAll('option');

		assert.deepEqual(
			[one, two, three].map((o) => o.textContent),
			['1', '2', '3']
		);

		// each expression runs once, although it is both the text and the value of its option
		log_calls.click();

		increment.click();
		await tick();

		assert.deepEqual(
			[one, two, three].map((o) => o.textContent),
			['3', '6', '9']
		);
		log_calls.click();

		assert.deepEqual(logs, [1, 1, 1, 2, 2, 2]);
		logs.length = 0;

		// the bound values are the numbers that are displayed, rather than their text
		for (const index of [0, 1, 2, 3, 4]) {
			select.selectedIndex = index;
			select.dispatchEvent(new Event('change', { bubbles: true }));
			await tick();
			log_selected.click();
		}

		assert.deepEqual(logs, [3, 6, 9, Number(random.textContent), 7]);
	}
});
