import { test } from '../../assert';
const tick = () => Promise.resolve();

export default test({
	async test({ assert, target }) {
		/** @type {any} */
		const el = document.createElement('custom-element');

		/** @type {string[]} */
		const events = [];
		const handler = (e) => {
			events.push(e.detail);
		};

		el.addEventListener('custom', handler);
		el.removeEventListener('custom', handler);

		target.appendChild(el);
		await tick();

		el.shadowRoot.querySelector('button').click();
		assert.deepEqual(events, []);

		// a listener removed while connected must stay removed after a reconnect
		const el2 = document.createElement('custom-element');
		target.appendChild(el2);
		await tick();

		/** @type {string[]} */
		const events2 = [];
		const handler2 = (e) => {
			events2.push(e.detail);
		};

		el2.addEventListener('custom', handler2);
		el2.removeEventListener('custom', handler2);
		el2.remove();
		await tick();

		target.appendChild(el2);
		await tick();

		el2.shadowRoot.querySelector('button').click();
		assert.deepEqual(events2, []);

		// removing a non-capturing listener must not drop a queued capture listener
		const el3 = document.createElement('custom-element');
		let calls = 0;
		const handler3 = () => {
			calls += 1;
		};

		el3.addEventListener('custom', handler3, { capture: true });
		el3.removeEventListener('custom', handler3);

		target.appendChild(el3);
		await tick();

		el3.shadowRoot.querySelector('button').click();
		assert.equal(calls, 1);
	}
});
