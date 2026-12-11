import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, warnings }) {
		const button = target.querySelector('button');
		button?.click();
		flushSync();
		await Promise.resolve();

		assert.htmlEqual(
			target.innerHTML,
			'<button>update</button><p>failed: boom</p><p>caught: boom</p><p>caught-no-failed: boom</p>'
		);
		assert.deepEqual(warnings, []);
	}
});
