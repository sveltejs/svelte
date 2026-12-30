import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	/** @param {unknown} error */
	transformError: (error) => ({ message: /** @type {Error} */ (error).message }),

	async test({ assert, target }) {
		const [output, errors] = target.querySelectorAll('output');

		async function settle() {
			for (let i = 0; i < 5; i++) await Promise.resolve();
			flushSync();
		}

		await settle();
		assert.htmlEqual(output.innerHTML, '<button>load failed</button>');

		// also when the server rendered the failed snippet, its outro throwing during `reset()`
		// makes the boundary fail again
		flushSync(() => output.querySelector('button')?.click());
		await settle();
		assert.htmlEqual(output.innerHTML, '<button>out failed</button>');
		assert.htmlEqual(errors.innerHTML, 'load failed, out failed');
	}
});
