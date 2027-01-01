import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],

	before_test() {
		const uploads = window.document.querySelectorAll('input');
		if (!uploads.length) return;

		// jsdom has no `DataTransfer`, so stand in for the picked and the empty `FileList`
		for (const upload of uploads) {
			Object.defineProperty(upload, 'files', {
				configurable: true,
				writable: true,
				value: { 0: { name: 'picked.txt' }, length: 1 }
			});
		}
		/** @type {any} */ (window).empty_files = { length: 0 };
	},

	after_test() {
		delete (/** @type {any} */ (window).empty_files);
	},

	async test({ assert, target }) {
		await tick();
		await tick();
		const [early, late] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		assert.deepEqual([early.files?.[0]?.name, late.files?.[0]?.name], ['picked.txt', 'picked.txt']);
		assert.equal(output.innerHTML, 'picked.txt picked.txt');
	}
});
