import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],

	before_test() {
		const [upload] = window.document.querySelectorAll('input');
		if (!upload) return;

		// jsdom has no `DataTransfer`, so stand in for an empty picker and a client-side `FileList`
		Object.defineProperty(upload, 'files', {
			configurable: true,
			writable: true,
			value: { length: 0 }
		});
		/** @type {any} */ (window).draft_files = { 0: { name: 'draft.txt' }, length: 1 };
	},

	after_test() {
		delete (/** @type {any} */ (window).draft_files);
	},

	async test({ assert, target }) {
		await tick();
		await tick();
		const [upload] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		assert.equal(upload.files?.[0]?.name, 'draft.txt');
		assert.equal(output.innerHTML, 'draft.txt');
	}
});
