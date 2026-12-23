import { flushSync } from 'svelte';
import { test } from '../../test';
import { normalise_inspect_logs } from '../../../helpers.js';

export default test({
	// in async mode, writing to state inside `$inspect(...)` is an error even if the state is local
	skip_async: true,

	compileOptions: {
		dev: true
	},

	async test({ assert, target, logs }) {
		const button = target.querySelector('button');
		flushSync(() => button?.click());

		assert.deepEqual(normalise_inspect_logs(logs), [
			'https://svelte.dev/a',
			'a',
			'https://svelte.dev/b',
			'b',
			'at HTMLButtonElement.click'
		]);
	}
});
