import { test } from '../../assert';

export default test({
	async test({ assert, target }) {
		/** @type {any} */
		const el = document.createElement('my-ping');
		target.appendChild(el);
		await Promise.resolve();

		/** @type {string[]} */
		const fired = [];
		/** @param {Event} event */
		const shared = (event) => fired.push(event.type);
		el.addEventListener('alpha', shared);
		el.addEventListener('beta', shared);
		el.removeEventListener('alpha', shared);
		el.removeEventListener('beta', shared, true); // different capture flag
		el.fire('alpha');
		el.fire('beta');
		assert.deepEqual(fired, ['beta']);

		// A late dispatch from the destroyed component must not reach the listener.
		const old_fire = el.fire;
		el.remove();
		await Promise.resolve();
		old_fire('beta');
		assert.deepEqual(fired, ['beta']);

		// Registering the same listener again on reconnect should be a no-op.
		el.addEventListener('beta', shared);
		target.appendChild(el);
		await Promise.resolve();
		el.fire('beta');
		assert.deepEqual(fired, ['beta', 'beta']);
	}
});
