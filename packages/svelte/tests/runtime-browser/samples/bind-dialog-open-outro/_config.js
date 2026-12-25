import { test, ok } from '../../assert';

const tick = () => new Promise((r) => setTimeout(r, 50));

export default test({
	async test({ assert, target }) {
		await tick();
		target.querySelector('button')?.click();
		await tick();

		// The outgoing dialog's close event must not reach the new dialog's binding
		const p = target.querySelector('p');
		ok(p);
		assert.equal(p.textContent, 'true');
		// The old dialog stays in the document until its outro ends
		const dialogs = target.querySelectorAll('dialog');
		assert.equal(dialogs[dialogs.length - 1].open, true);
	}
});
