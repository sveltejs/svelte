import { flushSync } from 'svelte';
import { test, ok } from '../../assert';

export default test({
	mode: ['hydrate'],

	before_test() {
		// pick a file in the server-rendered input before hydration, as a user could
		const input = document.querySelector('input');
		if (!input) return;

		const data = new DataTransfer();
		data.items.add(new File(['x'], 'picked.txt'));
		input.files = data.files;
		/** @type {any} */ (window).picked = true;
	},

	test({ assert, target }) {
		// nothing was picked when mounting on the client
		if (!(/** @type {any} */ (window).picked)) return;

		flushSync();
		const button = target.querySelector('button');
		const output = target.querySelector('output');
		ok(button && output);

		assert.equal(output.textContent, 'picked.txt');

		// the selection does not belong to the record that replaces the edited one
		flushSync(() => button.click());
		assert.equal(output.textContent, '');
	}
});
