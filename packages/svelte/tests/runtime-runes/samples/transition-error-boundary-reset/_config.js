import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [output, errors] = target.querySelectorAll('output');

		async function click() {
			flushSync(() => output.querySelector('button')?.click());
			for (let i = 0; i < 5; i++) await Promise.resolve();
			flushSync();
		}

		await click();
		assert.htmlEqual(output.innerHTML, '<button>load failed</button>');

		// the outro of the failed snippet throws during `reset()`, so the boundary fails again
		// instead of rendering its content next to the new failed snippet
		await click();
		assert.htmlEqual(output.innerHTML, '<button>out failed</button>');
		assert.htmlEqual(errors.innerHTML, 'load failed, out failed');
	}
});
