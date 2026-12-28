import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [invalid, valid] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '1970-01-01T00:00:00.000Z');

		flushSync(() => invalid.click());
		assert.htmlEqual(output.innerHTML, 'invalid');

		flushSync(() => valid.click());
		assert.htmlEqual(output.innerHTML, '1970-01-01T00:00:01.000Z');
	}
});
