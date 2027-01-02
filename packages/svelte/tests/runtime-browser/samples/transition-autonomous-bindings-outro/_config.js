import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	async test({ assert, target, window, waitUntil }) {
		const [button] = target.querySelectorAll('button');
		const [div] = target.querySelectorAll('div');
		const [output] = target.querySelectorAll('output');
		/** @type {unknown[]} */
		const errors = [];
		/** @param {ErrorEvent} event */
		const onerror = (event) => errors.push(event.error.message);
		window.addEventListener('error', onerror);

		const state = () => JSON.parse(output.textContent ?? 'null');
		const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

		try {
			await waitUntil(() => state().device === 100);
			assert.equal(state().width, 100);
			assert.equal(state().rect, 100);
			assert.equal(state().content, 100);
			assert.equal(state().border, 100);
			assert.equal(state().device, 100);
			assert.equal(state().windowWidth, window.innerWidth);
			assert.equal(state().dpr, window.devicePixelRatio);
			assert.equal(state().visibility, document.visibilityState);

			flushSync(() => button.click());
			assert.equal(div.isConnected, true);
			div.style.width = '200px';
			window.dispatchEvent(new Event('resize'));
			window.dispatchEvent(new Event('scroll'));
			window.dispatchEvent(new Event('offline'));
			document.dispatchEvent(new Event('visibilitychange'));
			document.dispatchEvent(new FocusEvent('focusin'));
			await frame();
			await frame();
			assert.equal(output.textContent, 'null');
			assert.deepEqual(errors, []);

			flushSync(() => button.click());
			assert.equal(target.querySelector('div'), div);
			div.style.width = '300px';
			await waitUntil(() => state().device === 300);
			assert.equal(state().width, 300);
			assert.equal(state().rect, 300);
			assert.equal(state().content, 300);
			assert.equal(state().border, 300);
			assert.equal(state().device, 300);
			assert.deepEqual(errors, []);
		} finally {
			window.removeEventListener('error', onerror);
		}
	}
});
