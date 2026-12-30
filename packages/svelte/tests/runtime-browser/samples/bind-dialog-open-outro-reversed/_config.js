import { test, ok } from '../../assert';

const tick = () => new Promise((r) => setTimeout(r, 50));

export default test({
	async test({ assert, target }) {
		await tick();
		const dialog = target.querySelector('dialog');
		const p = target.querySelector('p');
		ok(dialog);
		ok(p);

		dialog.querySelector('button')?.click();
		await tick();
		assert.equal(dialog.open, false);

		// The binding ignored the close event, so it has to reopen the dialog when it comes back
		/** @type {HTMLButtonElement | null} */ (target.querySelector('.show'))?.click();
		await tick();
		assert.equal(target.querySelector('dialog') === dialog, true);
		assert.equal(p.textContent, 'true');
		assert.equal(dialog.open, true);
	}
});
