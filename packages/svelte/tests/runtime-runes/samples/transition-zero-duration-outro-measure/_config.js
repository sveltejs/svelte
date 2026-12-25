import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		const [first, second] = target.querySelectorAll('p');

		assert.equal(first.style.height, '100px');

		flushSync(() => {
			button.click();
		});

		// the timed outro must have measured its sibling while it was still at
		// its natural height, not after the zero-duration outro collapsed it (#19442)
		assert.equal(second.dataset.measured, '100px');

		// ...after which the zero-duration outro does collapse it
		assert.equal(first.style.height, '0px');
	}
});
