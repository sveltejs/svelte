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

		el.append(document.createElement('span'));
		await wait();
		assert.deepEqual(logs, ['slot capture', 'slot true', 'div']);

		const named = document.createElement('span');
		named.slot = 'direct';
		el.append(named);
		await wait();
		assert.deepEqual(logs.splice(0), ['slot capture', 'slot true', 'div', 'direct', 'div']);

		el.enabled = false;
		await wait();
		el.append(document.createElement('span'));
		await wait();
		assert.deepEqual(logs.splice(0), ['div']);

		el.enabled = true;
		await wait();
		el.querySelector('span')?.remove();
		await wait();
		assert.deepEqual(logs.splice(0), ['slot capture', 'slot true', 'div']);
	}
});
