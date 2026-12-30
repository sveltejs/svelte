import { test, ok } from '../../assert';

const tick = () => new Promise((r) => setTimeout(r, 50));

export default test({
	async test({ assert, target }) {
		await tick();
		target.querySelector('button')?.click();
		await tick();

		// The getter has no dependencies, but the outgoing dialog must still be ignored
		const p = target.querySelector('p');
		ok(p);
		assert.equal(p.textContent, '2');
	}
});
