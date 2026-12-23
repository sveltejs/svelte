import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	skip_no_async: true,

	async test({ assert, target }) {
		const [resolve] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		// the error is thrown from a microtask, so catch it here instead of failing the run
		const listeners = process.rawListeners('uncaughtException');
		/** @type {string[]} */
		const errors = [];
		process.removeAllListeners('uncaughtException');
		process.on('uncaughtException', (error) => errors.push(error.message));

		try {
			// the error from the pending snippet's `out:` is still thrown, but the content shows and its effects run
			resolve.click();
			for (let i = 0; i < 5; i++) await tick();
			assert.htmlEqual(output.innerHTML, '<p>done</p>');
			assert.deepEqual(errors, ['out failed']);
			assert.equal(target.querySelector('span')?.textContent, 'ran');
		} finally {
			process.removeAllListeners('uncaughtException');
			for (const listener of listeners)
				process.on('uncaughtException', /** @type {any} */ (listener));
		}
	}
});
