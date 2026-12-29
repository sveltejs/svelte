import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: `<input type="checkbox"><output>false</output>`,

	test({ assert, target }) {
		const [input] = target.querySelectorAll('input');
		const [output] = target.querySelectorAll('output');

		flushSync(() => {
			input?.click();
		});

		assert.equal(input?.checked, true);
		assert.equal(output?.innerHTML, 'true');
	}
});
