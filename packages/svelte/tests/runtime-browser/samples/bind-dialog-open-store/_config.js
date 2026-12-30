import { test, ok } from '../../assert';

const tick = () => new Promise((r) => setTimeout(r, 50));

export default test({
	async test({ assert, target }) {
		const dialog = target.querySelector('dialog');
		const p = target.querySelector('p');
		ok(dialog);
		ok(p);

		// Focusing the input updates the store before the dialog's toggle event fires
		target.querySelector('button')?.click();
		await tick();
		assert.equal(dialog.open, true);
		assert.equal(p.textContent, 'true 0');

		dialog.querySelector('button')?.click();
		await tick();
		assert.equal(dialog.open, false);
		assert.equal(p.textContent, 'false 1');
	}
});
