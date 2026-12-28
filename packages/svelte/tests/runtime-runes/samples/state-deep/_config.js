import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [replace, increment, increment_item] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => increment.click());
		assert.htmlEqual(output.innerHTML, '1 0');

		flushSync(() => increment_item.click());
		assert.htmlEqual(output.innerHTML, '1 1');

		flushSync(() => replace.click());
		assert.htmlEqual(output.innerHTML, '10 1');

		flushSync(() => increment.click());
		assert.htmlEqual(output.innerHTML, '11 1');
	}
});
