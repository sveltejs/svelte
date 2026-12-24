import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [first, now] = target.querySelectorAll('input');
		const [button] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		flushSync(() => now.click());
		assert.htmlEqual(output.innerHTML, 'later|later,now');

		flushSync(() => button.click());
		const later = target.querySelectorAll('input')[2];
		assert.equal(later.checked, true);

		flushSync(() => later.click());
		assert.equal(first.checked, true);
		assert.htmlEqual(output.innerHTML, 'later|now');
	}
});
