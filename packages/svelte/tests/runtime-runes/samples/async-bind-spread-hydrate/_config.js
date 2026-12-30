import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],

	before_test() {
		// change the server-rendered inputs before hydration, as a user could
		const [spread, static_type, upload] = window.document.querySelectorAll('input');
		if (!upload) return;

		spread.checked = false;
		static_type.checked = false;

		// jsdom has no `DataTransfer`, so stand in for the `FileList` of a picked file
		const files = new (class {
			0 = { name: 'hello.txt' };
			length = 1;
		})();
		Object.defineProperty(upload, 'files', { configurable: true, writable: true, value: files });
	},

	async test({ assert, target }) {
		await tick();
		const [spread, static_type] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		assert.deepEqual([spread.checked, static_type.checked], [false, false]);
		assert.equal(output.innerHTML, 'false false hello.txt');
	}
});
