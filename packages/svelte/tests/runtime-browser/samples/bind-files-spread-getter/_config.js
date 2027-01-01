import { flushSync } from 'svelte';
import { test, ok } from '../../assert';

export default test({
	mode: ['hydrate'],

	before_test() {
		// pick files in the server-rendered inputs before hydration, as a user could
		for (const input of document.querySelectorAll('input')) {
			const data = new DataTransfer();
			data.items.add(new File(['x'], 'picked.txt'));
			input.files = data.files;
			/** @type {any} */ (window).picked = true;
		}

		/** @type {any} */ (window).hydrating_client = true;
	},

	test({ assert, target }) {
		// nothing was picked when mounting on the client
		if (!(/** @type {any} */ (window).picked)) return;

		flushSync();
		const form = target.querySelector('form');
		const button = target.querySelector('button');
		const output = target.querySelector('output');
		ok(form && button && output);

		const inputs = Array.from(target.querySelectorAll('input'));
		const selected = () => inputs.map((input) => input.files?.[0]?.name);
		const data = new FormData(form);

		assert.deepEqual(selected(), ['picked.txt', 'picked.txt']);
		assert.deepEqual(
			['plain', 'with_action'].map((name) => /** @type {File} */ (data.get(name)).name),
			['picked.txt', 'picked.txt']
		);
		assert.equal(output.textContent, 'picked.txt picked.txt');

		// later updates of the spread still apply
		flushSync(() => button.click());
		assert.deepEqual(selected(), ['from-field.txt', 'from-field.txt']);
	}
});
