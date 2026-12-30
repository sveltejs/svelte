import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],

	before_test() {
		// change a server-rendered input before hydration, as a user could
		const [input] = window.document.querySelectorAll('input');
		if (input) input.checked = false;
	},

	test({ assert, target }) {
		flushSync();
		const [first, second] = target.querySelectorAll('input');
		const [next_customer, next_draft] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.equal(output.innerHTML, 'false false');

		flushSync(() => second.click());
		assert.equal(output.innerHTML, 'false true');

		// neither edit belongs to the record that replaces the edited one
		flushSync(() => next_customer.click());
		assert.equal(first.checked, true);
		assert.equal(output.innerHTML, 'true true');

		flushSync(() => next_draft.click());
		assert.equal(second.checked, false);
		assert.equal(output.innerHTML, 'true false');
	}
});
