import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],

	before_test() {
		// change the server-rendered inputs before hydration, as a user could
		const [from_async, from_sync, ...uploads] = window.document.querySelectorAll('input');
		if (!uploads.length) return;

		from_async.checked = false;
		from_sync.checked = false;

		// jsdom has no `DataTransfer`, so stand in for the `FileList` of a picked file
		for (const upload of uploads) {
			const files = new (class {
				0 = { name: 'hello.txt' };
				length = 1;
			})();
			Object.defineProperty(upload, 'files', { configurable: true, writable: true, value: files });
		}
	},

	async test({ assert, target }) {
		await tick();
		await tick();
		const [from_async, from_sync] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		assert.deepEqual([from_async.checked, from_sync.checked], [false, false]);
		assert.equal(output.innerHTML, 'false false hello.txt hello.txt');
	}
});
