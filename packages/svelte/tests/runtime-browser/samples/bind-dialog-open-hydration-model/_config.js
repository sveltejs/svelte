import { test, ok } from '../../assert';

const tick = () => new Promise((r) => setTimeout(r, 50));
let hydrate = false;

export default test({
	before_test() {
		const input = /** @type {HTMLInputElement | null} */ (document.querySelector('input'));
		hydrate = !!input;

		// The user checks the box before hydration, which also updates the dialog's state
		input?.click();
	},

	async test({ assert, target }) {
		if (!hydrate) return;

		await tick();
		const p = target.querySelector('p');
		ok(p);
		assert.equal(target.querySelector('input')?.checked, true);
		assert.equal(target.querySelector('dialog')?.open, true);
		assert.equal(p.textContent, 'true');
	}
});
