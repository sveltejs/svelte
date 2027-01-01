import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	test({ assert, target, hydrate }) {
		const [output] = target.querySelectorAll('output');
		const [button] = target.querySelectorAll('button');

		// WebKit can split long text just before a combining sequence.
		/** @type {Text} */ (output.firstChild).splitText(65_535);
		hydrate();
		flushSync();

		flushSync(() => button.click());
		assert.equal(output.value, 'ok');
	}
});
