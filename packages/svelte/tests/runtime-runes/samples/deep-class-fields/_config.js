import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [override, increment, reset] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => override.click());
		flushSync(() => increment.click());
		assert.htmlEqual(output.innerHTML, '11');

		flushSync(() => reset.click());
		assert.htmlEqual(output.innerHTML, '1');
	}
});
