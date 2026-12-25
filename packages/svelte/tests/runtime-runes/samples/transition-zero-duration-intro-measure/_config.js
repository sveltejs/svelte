import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');

		flushSync(() => {
			button.click();
		});

		const [parent, child] = target.querySelectorAll('div');

		// the timed parent intro must have measured the DOM before the child's
		// zero-duration `tick` mutated it (#19442)
		assert.equal(parent.dataset.measured, 'unset');

		// the child's tick still ran, only later
		assert.equal(child.dataset.t, '1');
	}
});
