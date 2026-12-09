import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target }) {
		const [break_button, restore_button, increment_button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, 'x = 0, effect saw 0');

		// the {#if} throws while the $effect.root is scheduled in the same flush
		assert.throws(
			() => flushSync(() => break_button.click()),
			/Cannot read properties of undefined/
		);

		flushSync(() => restore_button.click());
		flushSync(() => increment_button.click());
		flushSync(() => increment_button.click());

		// the effect inside $effect.root keeps running after the error
		assert.htmlEqual(output.innerHTML, 'x = 3, effect saw 3');
	}
});
