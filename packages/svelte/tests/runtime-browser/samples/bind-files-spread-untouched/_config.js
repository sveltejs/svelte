import { flushSync } from 'svelte';
import { test, ok } from '../../assert';

export default test({
	test({ assert, target }) {
		flushSync();
		const form = target.querySelector('form');
		const output = target.querySelector('output');
		ok(form && output);

		const data = new FormData(form);
		const submitted = ['with_action', 'without_action'].map(
			(name) => /** @type {File} */ (data.get(name)).name
		);

		assert.deepEqual(submitted, ['draft.txt', 'draft.txt']);
		assert.equal(output.textContent, 'draft.txt draft.txt');
	}
});
