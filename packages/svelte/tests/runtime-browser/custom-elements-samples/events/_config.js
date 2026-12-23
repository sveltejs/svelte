import { test } from '../../assert';
const tick = () => Promise.resolve();

export default test({
	async test({ assert, target }) {
		/** @type {any} */
		const el = document.createElement('custom-element');

		/** @type {string[]} */
		const events = [];
		const custom_before = () => {
			events.push('before');
		};
		const click_before = () => {
			events.push('click_before');
		};
		const removed = () => events.push('removed');

		el.addEventListener('custom', custom_before);
		el.addEventListener('custom', removed);
		el.removeEventListener('custom', removed);
		el.removeEventListener('custom', custom_before, true); // different capture flag

		target.appendChild(el);
		el.addEventListener('click', click_before);

		await tick();

		el.addEventListener('custom', (e) => {
			events.push(e.detail);
		});
		el.addEventListener('click', () => {
			events.push('click');
		});

		el.shadowRoot.querySelector('button').click();
		assert.deepEqual(events, ['before', 'foo', 'click_before', 'click']);

		el.removeEventListener('custom', custom_before);
		el.removeEventListener('click', click_before);
		el.shadowRoot.querySelector('button').click();
		assert.deepEqual(events, ['before', 'foo', 'click_before', 'click', 'foo', 'click']);

		// A listener removed while connected must stay removed after reconnection
		events.length = 0;
		el.addEventListener('custom', removed, { capture: true });
		el.removeEventListener('custom', removed, true);
		el.remove();
		await tick();
		target.appendChild(el);
		await tick();

		el.shadowRoot.querySelector('button').click();
		assert.deepEqual(events, ['foo', 'click']);
	}
});
