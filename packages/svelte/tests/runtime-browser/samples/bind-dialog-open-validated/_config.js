import { test, ok } from '../../assert';

const tick = () => new Promise((r) => setTimeout(r, 50));

export default test({
	async test({ assert, target }) {
		await tick();
		const [locked, stuck] = target.querySelectorAll('dialog');
		const p = target.querySelector('p');
		ok(p);

		// The setter rejects the change, so the dialog has to go back to the bound value
		locked.showModal();
		await tick();
		assert.equal(locked.open, false);
		assert.equal(locked.matches(':modal'), false, 'the page is not left inert');
		assert.equal(p.textContent, 'false true');

		stuck.close();
		await tick();
		assert.equal(stuck.open, true);
		assert.equal(p.textContent, 'false true');

		// and it still follows the setter once that accepts the change
		target.querySelector('button')?.click();
		await tick();
		locked.showModal();
		stuck.close();
		await tick();
		assert.equal(locked.open, true);
		assert.equal(locked.matches(':modal'), true, 'the modal is left alone');
		assert.equal(stuck.open, false);
		assert.equal(p.textContent, 'true false');
	}
});
