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
		logs.length = 0;

		const append = async () => {
			el.append(document.createElement('span'));
			await wait();
			return logs.splice(0);
		};

		// dispatching an event doesn't call `attrs` again, so `once` keeps its state
		assert.deepEqual(await append(), ['slotchange 1']);
		assert.deepEqual(await append(), []);
		assert.deepEqual(await append(), []);

		// changing its argument does
		el.id = 2;
		await wait();
		assert.deepEqual(await append(), ['attrs 2', 'slotchange 2']);
		assert.deepEqual(await append(), []);
	}
});
