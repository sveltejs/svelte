import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	// The compiler cannot see the spread's `type`, so it accepts `bind:checked`
	// without a diagnostic. At runtime the input stays a text input and the
	// checkbox binding has no visible effect: the value remains `false`.
	html: `<input type="text"><output>false</output>`,

	test({ assert, target }) {
		const [input] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		assert.equal(input?.type, 'text');
		flushSync(() => {
			input?.click();
		});
		assert.equal(input?.type, 'text');
		assert.equal(output?.innerHTML, 'false');
	}
});
