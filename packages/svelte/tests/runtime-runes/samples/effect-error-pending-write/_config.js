import { flushSync } from 'svelte';
import { test } from '../../test';

// An effect writes state and then throws, which leaves its write in a batch that is never flushed.
// The next write to the same state has to pick it up, or the `{#if}` stays as it is forever
export default test({
	mode: ['client'],

	test({ assert, target }) {
		const [bad, toggle] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		bad.click();
		assert.throws(() => flushSync(), 'oops');

		toggle.click(); // loading = false
		flushSync();
		assert.htmlEqual(output.innerHTML, '<p>idle</p>');

		toggle.click(); // loading = true
		flushSync();
		assert.htmlEqual(output.innerHTML, '<p>loading...</p>');

		toggle.click();
		flushSync();
		assert.htmlEqual(output.innerHTML, '<p>idle</p>');
	}
});
