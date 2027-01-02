import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],

	before_test() {
		for (const select of document.querySelectorAll('select')) {
			select.selectedIndex = 1;
		}
	},

	async test({ assert, target }) {
		await tick();
		await tick();

		// the values of awaited options aren't known while hydrating, and a
		// number must not become the string the server rendered
		assert.equal(target.querySelector('output')?.textContent, '[1,1,"text b","b"]');

		const selects = [...target.querySelectorAll('select')];
		assert.deepEqual(
			selects.map((select) => select.selectedIndex),
			[0, 0, 1, 1]
		);
	}
});
