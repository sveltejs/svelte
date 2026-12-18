import { test } from '../../assert';

const tick = () => new Promise((r) => setTimeout(r, 50));

export default test({
	async test({ assert, target, window }) {
		/** @type {string[]} */
		const errors = [];
		/** @param {ErrorEvent} e */
		const onerror = (e) => errors.push(e.message);
		window.addEventListener('error', onerror);

		target.querySelector('button')?.click();
		await tick();
		window.removeEventListener('error', onerror);

		assert.equal(target.querySelector('dialog'), null);
		assert.deepEqual(errors, []);
	}
});
