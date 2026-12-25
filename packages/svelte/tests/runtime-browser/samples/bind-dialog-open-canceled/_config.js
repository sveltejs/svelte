import { test, ok } from '../../assert';

const tick = () => new Promise((r) => setTimeout(r, 50));

export default test({
	async test({ assert, target }) {
		const dialog = target.querySelector('dialog');
		const open = /** @type {HTMLButtonElement} */ (target.querySelector('.open'));
		const allow = /** @type {HTMLButtonElement} */ (target.querySelector('.allow'));
		const p = target.querySelector('p');
		ok(dialog);
		ok(p);

		open.click();
		await tick();
		assert.equal(dialog.open, false);
		assert.equal(p.textContent, 'false', 'canceling beforetoggle resets the binding');

		allow.click();
		open.click();
		await tick();
		assert.equal(dialog.open, true);
		assert.equal(p.textContent, 'true');
	}
});
