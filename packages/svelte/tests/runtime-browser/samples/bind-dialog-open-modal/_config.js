import { test, ok } from '../../assert';

const tick = () => new Promise((r) => setTimeout(r, 50));

export default test({
	async test({ assert, target }) {
		await tick();
		const dialog = target.querySelector('dialog');
		const p = target.querySelector('p');
		ok(dialog);
		ok(p);

		// An action that runs before the binding opens the dialog as a modal. The bound value
		// closes it with `close()`, which also ends the modal state
		assert.equal(dialog.open, false);
		assert.equal(dialog.matches(':modal'), false, 'the page is not left inert');
		assert.equal(p.textContent, 'false');

		dialog.showModal();
		await tick();
		assert.equal(p.textContent, 'true');

		dialog.querySelector('button')?.click();
		await tick();
		assert.equal(dialog.open, false);
		assert.equal(dialog.matches(':modal'), false);
		assert.equal(p.textContent, 'false');
	}
});
