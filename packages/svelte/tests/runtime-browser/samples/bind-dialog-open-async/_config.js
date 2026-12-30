import { test, ok } from '../../assert';

/** @param {number} ms */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export default test({
	mode: ['client'],
	compileOptions: {
		experimental: {
			async: true
		}
	},
	async test({ assert, target, window }) {
		/** @type {string[]} */
		const errors = [];
		/** @param {ErrorEvent} e */
		const onerror = (e) => errors.push(e.message);
		window.addEventListener('error', onerror);

		await wait(300);
		const dialog = target.querySelector('dialog');
		const restore = /** @type {HTMLButtonElement | null} */ (target.querySelector('.restore'));
		ok(dialog);
		ok(restore);

		// The dialog stays in the document until the promise resolves, but `item` is already null
		dialog.querySelector('button')?.click();
		await wait(50);
		assert.deepEqual(errors, []);
		assert.equal(target.querySelector('dialog') === dialog, true);

		// If the dialog is kept after all, it gets the bound value again
		restore.click();
		await wait(500);
		assert.equal(target.querySelector('dialog')?.open, true);

		/** @type {HTMLButtonElement | null} */ (target.querySelector('dialog button'))?.click();
		await wait(300);
		assert.equal(target.querySelector('dialog'), null);

		window.removeEventListener('error', onerror);
		assert.deepEqual(errors, []);
	}
});
