import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	skip_mode: ['client'],

	test({ assert, target, hydrate }) {
		const [input, checkbox] = target.querySelectorAll('input');
		input.focus();
		input.select();

		hydrate();
		flushSync();

		assert.equal(input.selectionStart, 0);
		assert.equal(input.selectionEnd, 6);
		assert.equal(input.defaultValue, '');
		assert.equal(checkbox.value, 'keep');
	}
});
