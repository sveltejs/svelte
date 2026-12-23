import { flushSync } from 'svelte';
import { test } from '../../test';

// Like `effect-teardown-eager-block-intro-write`, but the `onintrostart` handler causes a teardown itself. That one
// sees the earlier write to `other`, not the one that an effect makes after the branch was re-selected
export default test({
	mode: ['client'],
	skip_no_async: true,

	test({ assert, target, logs }) {
		const [hide, increment] = target.querySelectorAll('button');

		flushSync(() => hide.click());
		flushSync(() => increment.click());

		assert.deepEqual(logs, ['other=1']);
	}
});
