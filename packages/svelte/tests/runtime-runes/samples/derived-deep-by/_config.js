import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [mutate, override, recompute] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		assert.htmlEqual(output.innerHTML, '0:0:true:1:0');

		flushSync(() => mutate.click());
		assert.htmlEqual(output.innerHTML, '1:1:true:1:1');

		flushSync(() => override.click());
		assert.htmlEqual(output.innerHTML, '10:20:true:1:1');

		flushSync(() => mutate.click());
		assert.htmlEqual(output.innerHTML, '11:21:true:1:2');

		flushSync(() => recompute.click());
		assert.htmlEqual(output.innerHTML, '5:10:true:1:5');

		flushSync(() => mutate.click());
		assert.htmlEqual(output.innerHTML, '6:11:true:1:6');
	}
});
