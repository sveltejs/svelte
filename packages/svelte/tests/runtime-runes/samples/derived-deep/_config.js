import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [increment, override, recompute] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => increment.click());
		assert.htmlEqual(output.innerHTML, '1');

		flushSync(() => override.click());
		assert.htmlEqual(output.innerHTML, '10');

		flushSync(() => increment.click());
		assert.htmlEqual(output.innerHTML, '11');

		flushSync(() => recompute.click());
		assert.htmlEqual(output.innerHTML, '5');

		flushSync(() => increment.click());
		assert.htmlEqual(output.innerHTML, '6');
	}
});
