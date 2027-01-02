import { test } from '../../assert';
const wait = () => new Promise((resolve) => setTimeout(resolve));

export default test({
	async test({ assert, target }) {
		target.innerHTML = '<custom-element></custom-element>';
		/** @type {any} */
		const el = target.querySelector('custom-element');

		/** @type {string[]} */
		const logs = [];
		el.log = (/** @type {string} */ message) => logs.push(message);

		await wait();

		const append = async (/** @type {string} */ slot) => {
			const span = document.createElement('span');
			span.slot = slot;
			el.append(span);
			await wait();
			return logs.splice(0);
		};

		// the last attribute wins
		assert.deepEqual(await append('spread-first'), ['explicit capture', 'explicit']);
		assert.deepEqual(await append('spread-last'), ['spread capture', 'spread']);
	}
});
