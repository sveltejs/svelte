import { test, ok } from '../../assert';

const tick = () => new Promise((r) => setTimeout(r, 50));

export default test({
	async test({ assert, target }) {
		const submit = /** @type {HTMLButtonElement} */ (target.querySelector('.submit'));
		const toggle = /** @type {HTMLButtonElement} */ (target.querySelector('.toggle'));
		const p = target.querySelector('p');
		ok(p);

		submit.click();
		await tick();
		assert.equal(p.textContent, 'false 1', 'toggle and close events only call the setter once');

		toggle.click();
		await tick();
		toggle.click();
		await tick();
		assert.equal(p.textContent, 'false 1', 'changes from the binding do not call the setter');
	}
});
