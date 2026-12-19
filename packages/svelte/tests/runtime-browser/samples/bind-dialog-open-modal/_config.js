import { test, ok } from '../../assert';

const tick = () => new Promise((r) => setTimeout(r, 50));

export default test({
	async test({ assert, target }) {
		await tick();
		const dialog = target.querySelector('dialog');
		const p = target.querySelector('p');
		ok(dialog);
		ok(p);

		// An action that runs before the binding can open the dialog as a modal
		assert.equal(dialog.open, true);
		assert.equal(dialog.matches(':modal'), true);
		assert.equal(p.textContent, 'true');

		dialog.querySelector('button')?.click();
		await tick();
		assert.equal(dialog.open, false);
		assert.equal(dialog.matches(':modal'), false, 'the page is no longer inert');
		assert.equal(p.textContent, 'false');
	}
});
