import { test, ok } from '../../assert';

const tick = () => new Promise((r) => setTimeout(r, 50));

let hydrate = false;

export default test({
	before_test() {
		const a = /** @type {HTMLDialogElement | null} */ (document.querySelector('.a'));
		const b = /** @type {HTMLDialogElement | null} */ (document.querySelector('.b'));
		hydrate = !!a;

		// The user closes one dialog and opens the other before hydration
		a?.close();
		b?.showModal();
	},

	async test({ assert, target }) {
		if (!hydrate) return;

		const a = /** @type {HTMLDialogElement} */ (target.querySelector('.a'));
		const b = /** @type {HTMLDialogElement} */ (target.querySelector('.b'));
		const p = target.querySelector('p');
		ok(p);

		await tick();
		assert.equal(a.open, false, 'stays closed');
		assert.equal(b.open, true, 'stays open');
		assert.equal(b.matches(':modal'), true);
		assert.equal(p.textContent, 'false true');
	}
});
