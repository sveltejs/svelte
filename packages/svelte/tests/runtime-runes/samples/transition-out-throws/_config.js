import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, raf }) {
		const [hide, remove, count, remount, clear, hide_caught, hide_cleanup] =
			target.querySelectorAll('button');
		const [branch, list, unmounted, fallback, boundary, caught, cleanup] =
			target.querySelectorAll('output');

		/**
		 * During an update, the error is thrown once the update is done
		 * @param {() => void} fn
		 */
		async function uncaught(fn) {
			const listeners = process.rawListeners('uncaughtException');
			/** @type {string[]} */
			const errors = [];
			process.removeAllListeners('uncaughtException');
			process.on('uncaughtException', (error) => errors.push(error.message));

			try {
				fn();
				await new Promise((fulfil) => setTimeout(fulfil, 0));
			} finally {
				process.removeAllListeners('uncaughtException');
				for (const listener of listeners)
					process.on('uncaughtException', /** @type {any} */ (listener));
			}

			return errors;
		}

		// the error is still thrown, but the element leaves as if it had no outro
		assert.deepEqual(await uncaught(() => flushSync(() => hide.click())), ['out failed']);
		assert.htmlEqual(branch.innerHTML, '');

		// a throwing row doesn't stop the other rows from leaving, with or without an outro
		assert.deepEqual(await uncaught(() => flushSync(() => remove.click())), ['out failed']);
		raf.tick(50);
		raf.tick(150);
		flushSync(() => count.click());
		assert.htmlEqual(list.innerHTML, '<p>3: 1</p>');

		// `unmount` still rejects with the error, also during an update
		flushSync(() => remount.click());
		await Promise.resolve();
		flushSync();
		assert.htmlEqual(unmounted.innerHTML, 'out failed');
		assert.htmlEqual(target.querySelector('div')?.innerHTML ?? '', '');

		// the rest of the update still happens, here `{:else}` and its attachment
		assert.deepEqual(await uncaught(() => flushSync(() => clear.click())), ['out failed']);
		assert.htmlEqual(fallback.innerHTML, '<p class="attached">empty</p>');

		// `reset()` still renders the content
		flushSync(() => boundary.querySelector('button')?.click());
		assert.htmlEqual(boundary.innerHTML, '<button>retry</button>');
		flushSync(() => boundary.querySelector('button')?.click());
		assert.htmlEqual(boundary.innerHTML, '<button>loaded</button>');

		// a teardown that throws once an outro has finished still throws during the update
		assert.throws(() => flushSync(() => hide_cleanup.click()), 'cleanup failed');
		assert.htmlEqual(cleanup.innerHTML, '');

		// a boundary still gets the error where it did before, which is without the `async` flag
		if (process.env.SVELTE_NO_ASYNC) {
			flushSync(() => hide_caught.click());
			assert.htmlEqual(caught.innerHTML, '<p>out failed</p>');
		}
	}
});
